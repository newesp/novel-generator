import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import { buildProviderTarget, parseAllowedHosts, type CloudProxyProvider } from '../src/lib/cloud/proxy-policy.js';
import { providerErrorMessage } from '../src/lib/cloud/provider-error.js';

const MAX_REQUEST_BYTES = 16 * 1024;
const MAX_RESPONSE_BYTES = 1024 * 1024;

interface ProxyBody {
  profileId?: unknown;
  apiKey?: unknown;
}

function reject(res: VercelResponse, status: number, error: string) {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(status).json({ error });
}

async function readLimitedBody(response: Response): Promise<Uint8Array> {
  const declared = Number(response.headers.get('content-length') ?? 0);
  if (declared > MAX_RESPONSE_BYTES) throw new Error('response-too-large');
  if (!response.body) return new Uint8Array();
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_RESPONSE_BYTES) {
      await reader.cancel();
      throw new Error('response-too-large');
    }
    chunks.push(value);
  }
  const result = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return result;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return reject(res, 405, 'Method not allowed.');
  const contentLength = Number(req.headers['content-length'] ?? 0);
  if (contentLength > MAX_REQUEST_BYTES) return reject(res, 413, 'Request is too large.');

  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : '';
  if (!token) return reject(res, 401, 'Authentication required.');

  const supabaseUrl = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!supabaseUrl || !supabaseKey) return reject(res, 503, 'Cloud service is not configured.');

  const body = (req.body ?? {}) as ProxyBody;
  if (typeof body.profileId !== 'string' || typeof body.apiKey !== 'string' || !body.apiKey.trim()) {
    return reject(res, 400, 'Profile and API key are required.');
  }
  if (Buffer.byteLength(JSON.stringify(body), 'utf8') > MAX_REQUEST_BYTES) {
    return reject(res, 413, 'Request is too large.');
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  if (userError || !userData.user) return reject(res, 401, 'Login session is invalid.');
  const { data: allowed, error: allowedError } = await supabase.rpc('is_current_user_allowed');
  if (allowedError || allowed !== true) return reject(res, 403, 'Account is not allowed.');

  const { data: profile, error: profileError } = await supabase
    .from('llm_profiles')
    .select('id, provider, base_url, model, timeout_sec')
    .eq('id', body.profileId)
    .single();
  if (profileError || !profile) return reject(res, 404, 'Profile was not found.');
  if (!['custom', 'google', 'grok', 'anthropic'].includes(String(profile.provider))) {
    return reject(res, 400, 'Provider is not supported.');
  }

  let target: URL;
  try {
    target = buildProviderTarget(
      profile.provider as CloudProxyProvider,
      String(profile.base_url),
      String(profile.model),
      parseAllowedHosts(process.env.LLM_PROXY_ALLOWED_HOSTS),
    );
  } catch (error) {
    return reject(res, 400, error instanceof Error ? error.message : 'Provider URL is not allowed.');
  }

  const controller = new AbortController();
  const timeoutMs = Math.max(30, Math.min(300, Number(profile.timeout_sec) || 30)) * 1000;
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const provider = profile.provider as CloudProxyProvider;
    const headers: Record<string, string> = { 'content-type': 'application/json' };
    if (provider === 'anthropic') {
      headers['x-api-key'] = body.apiKey;
      headers['anthropic-version'] = '2023-06-01';
    } else if (provider === 'google') {
      headers['x-goog-api-key'] = body.apiKey;
    } else {
      headers.authorization = `Bearer ${body.apiKey}`;
    }
    const requestBody = provider === 'google'
      ? {
          contents: [{ role: 'user', parts: [{ text: 'Say "OK"' }] }],
          generationConfig: { maxOutputTokens: 10, temperature: 0 },
        }
      : provider === 'anthropic'
      ? {
          model: profile.model,
          messages: [{ role: 'user', content: 'Say "OK"' }],
          max_tokens: 10,
          temperature: 0,
        }
      : {
          model: profile.model,
          messages: [{ role: 'user', content: 'Say "OK"' }],
          max_tokens: 10,
          temperature: 0,
        };
    const upstream = await fetch(target, {
      method: 'POST',
      redirect: 'manual',
      signal: controller.signal,
      headers,
      body: JSON.stringify(requestBody),
    });
    if (upstream.status >= 300 && upstream.status < 400) {
      return reject(res, 502, 'Provider redirects are not allowed.');
    }
    const bytes = await readLimitedBody(upstream);
    if (!upstream.ok) return reject(res, 502, providerErrorMessage(upstream.status, new TextDecoder().decode(bytes)));
    const payload = JSON.parse(new TextDecoder().decode(bytes)) as {
      choices?: Array<{ finish_reason?: string; message?: { content?: string } }>;
      candidates?: Array<{ finishReason?: string; content?: { parts?: Array<{ text?: string }> } }>;
      content?: Array<{ type?: string; text?: string }>;
      stop_reason?: string;
    };
    const finishReason = provider === 'google'
      ? payload.candidates?.[0]?.finishReason
      : provider === 'anthropic'
      ? payload.stop_reason
      : payload.choices?.[0]?.finish_reason;
    const truncated = provider === 'google'
      ? finishReason !== undefined && finishReason !== 'STOP'
      : provider === 'anthropic'
      ? finishReason === 'max_tokens'
      : finishReason === 'length';
    if (truncated) return reject(res, 502, `Provider response was truncated (${finishReason}).`);
    const text = provider === 'google'
      ? payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('')
      : provider === 'anthropic'
      ? payload.content?.filter((part) => part.type === 'text').map((part) => part.text ?? '').join('')
      : payload.choices?.[0]?.message?.content;
    if (typeof text !== 'string') return reject(res, 502, 'Provider returned an invalid response.');
    return res.status(200).json({ text: text.slice(0, 200) });
  } catch (error) {
    const message = error instanceof Error && error.message === 'response-too-large'
      ? 'Provider response is too large.'
      : error instanceof DOMException && error.name === 'AbortError'
      ? 'Provider request timed out.'
      : 'Provider connection failed.';
    return reject(res, 502, message);
  } finally {
    clearTimeout(timeout);
  }
}
