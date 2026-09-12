import { describe, expect, it } from 'vitest';
import { buildProviderTarget, parseAllowedHosts } from './proxy-policy';

describe('cloud LLM proxy policy', () => {
  const allowed = parseAllowedHosts('api.openai.com,integrate.api.nvidia.com');

  it('builds only the fixed chat completions path for an allowed HTTPS base URL', () => {
    expect(buildProviderTarget('custom', 'https://api.openai.com/v1/', 'gpt-4o-mini', allowed).toString())
      .toBe('https://api.openai.com/v1/chat/completions');
  });

  it('builds provider-specific fixed paths without putting the API key in the URL', () => {
    const providerHosts = parseAllowedHosts('generativelanguage.googleapis.com,api.anthropic.com,api.x.ai');
    expect(buildProviderTarget('google', 'https://generativelanguage.googleapis.com/v1beta', 'gemini-2.0-flash', providerHosts).toString())
      .toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent');
    expect(buildProviderTarget('anthropic', 'https://api.anthropic.com/v1', 'claude-sonnet-4', providerHosts).toString())
      .toBe('https://api.anthropic.com/v1/messages');
    expect(buildProviderTarget('grok', 'https://api.x.ai/v1', 'grok-3', providerHosts).toString())
      .toBe('https://api.x.ai/v1/chat/completions');
  });

  it('repairs a saved Gemini OpenAI-compatibility base URL before using the native API', () => {
    const providerHosts = parseAllowedHosts('generativelanguage.googleapis.com');
    expect(buildProviderTarget(
      'google',
      'https://generativelanguage.googleapis.com/v1beta/openai/',
      'gemini-3.5-flash-lite',
      providerHosts,
    ).toString()).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
    );
  });

  it.each([
    'http://api.openai.com/v1',
    'https://localhost/v1',
    'https://127.0.0.1/v1',
    'https://metadata.google.internal/v1',
    'https://evil.example/v1',
    'https://api.openai.com/v1?next=https://evil.example',
  ])('rejects an unsafe or unapproved target: %s', (baseUrl) => {
    expect(() => buildProviderTarget('custom', baseUrl, 'gpt-4o-mini', allowed)).toThrow();
  });
});
