import type { LLMProvider } from '../../types';
import { cloudClient } from './client';
import { getSessionKey } from './session-key-vault';
import { normalizeProviderBaseUrl } from './proxy-policy';

export interface CloudLLMProfile {
  id: string;
  name: string;
  provider: LLMProvider;
  baseUrl: string;
  model: string;
  temperature: number;
  maxTokens: number;
  timeoutSec: number;
}

interface ProfileRow {
  id: string;
  name: string;
  provider: LLMProvider;
  base_url: string;
  model: string;
  temperature: number;
  max_tokens: number;
  timeout_sec: number;
}

function requireClient() {
  if (!cloudClient) throw new Error('Cloud mode is not configured.');
  return cloudClient;
}

function toProfile(row: ProfileRow): CloudLLMProfile {
  return {
    id: row.id,
    name: row.name,
    provider: row.provider,
    baseUrl: normalizeProviderBaseUrl(row.provider, row.base_url),
    model: row.model,
    temperature: row.temperature,
    maxTokens: row.max_tokens,
    timeoutSec: row.timeout_sec,
  };
}

export async function listCloudLLMProfiles(): Promise<CloudLLMProfile[]> {
  const { data, error } = await requireClient().from('llm_profiles').select('*').order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return ((data ?? []) as ProfileRow[]).map(toProfile);
}

export async function saveCloudLLMProfile(profile: CloudLLMProfile): Promise<void> {
  const row = {
    id: profile.id,
    name: profile.name.trim(),
    provider: profile.provider,
    base_url: profile.baseUrl.trim(),
    model: profile.model.trim(),
    temperature: profile.temperature,
    max_tokens: profile.maxTokens,
    timeout_sec: profile.timeoutSec,
    updated_at: new Date().toISOString(),
  };
  const { error } = await requireClient().from('llm_profiles').upsert(row);
  if (error) throw new Error(error.message);
}

export async function deleteCloudLLMProfile(profileId: string): Promise<void> {
  const { error } = await requireClient().from('llm_profiles').delete().eq('id', profileId);
  if (error) throw new Error(error.message);
}

export async function verifyCloudLLMProfile(profileId: string): Promise<string> {
  const key = getSessionKey(profileId);
  if (!key) throw new Error('Enter an API key for this browser tab first.');
  const { data } = await requireClient().auth.getSession();
  const accessToken = data.session?.access_token;
  if (!accessToken) throw new Error('Your login session has expired.');
  const response = await fetch('/api/llm-proxy', {
    method: 'POST',
    headers: {
      'authorization': `Bearer ${accessToken}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ profileId, apiKey: key }),
  });
  const payload = await response.json().catch(() => ({})) as { text?: string; error?: string };
  if (!response.ok) throw new Error(payload.error || `Connection test failed (${response.status}).`);
  return payload.text ?? 'OK';
}
