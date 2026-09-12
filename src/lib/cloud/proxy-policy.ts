const DEFAULT_ALLOWED_HOSTS = [
  'api.openai.com',
  'api.x.ai',
  'api.anthropic.com',
  'generativelanguage.googleapis.com',
];

export type CloudProxyProvider = 'custom' | 'google' | 'grok' | 'anthropic';

export function normalizeProviderBaseUrl(provider: CloudProxyProvider, baseUrl: string): string {
  if (provider !== 'google') return baseUrl;
  try {
    const target = new URL(baseUrl);
    if (
      target.hostname.toLowerCase() === 'generativelanguage.googleapis.com'
      && /^\/v1(?:beta)?\/openai\/?$/.test(target.pathname)
    ) {
      target.pathname = target.pathname.replace(/\/openai\/?$/, '');
      return target.toString().replace(/\/$/, '');
    }
  } catch {
    // buildProviderTarget reports the canonical invalid URL error below.
  }
  return baseUrl;
}

export function parseAllowedHosts(raw?: string): ReadonlySet<string> {
  const hosts = (raw?.split(',') ?? DEFAULT_ALLOWED_HOSTS)
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);
  return new Set(hosts);
}

export function buildProviderTarget(
  provider: CloudProxyProvider,
  baseUrl: string,
  model: string,
  allowedHosts: ReadonlySet<string>,
): URL {
  let target: URL;
  try {
    target = new URL(normalizeProviderBaseUrl(provider, baseUrl));
  } catch {
    throw new Error('Invalid provider base URL.');
  }
  if (target.protocol !== 'https:') throw new Error('Provider base URL must use HTTPS.');
  if (target.username || target.password || target.search || target.hash) {
    throw new Error('Provider base URL cannot contain credentials, a query, or a fragment.');
  }
  if (!allowedHosts.has(target.hostname.toLowerCase())) {
    throw new Error('Provider host is not allowed.');
  }
  const basePath = target.pathname.replace(/\/$/, '');
  switch (provider) {
    case 'google':
      if (!model.trim()) throw new Error('Provider model is required.');
      target.pathname = `${basePath}/models/${encodeURIComponent(model)}:generateContent`;
      break;
    case 'anthropic':
      target.pathname = `${basePath}/messages`;
      break;
    case 'grok':
    case 'custom':
      target.pathname = `${basePath}/chat/completions`;
      break;
  }
  return target;
}
