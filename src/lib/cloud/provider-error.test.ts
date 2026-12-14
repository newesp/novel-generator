import { describe, expect, it } from 'vitest';
import { providerErrorMessage } from './provider-error';

describe('safe provider error classification', () => {
  it('explains Google invalid key failures without echoing upstream content', () => {
    const message = providerErrorMessage(400, JSON.stringify({ error: {
      message: 'API key not valid. Please pass a valid API key. secret-fixture',
    } }));
    expect(message).toContain('API Key 無效');
    expect(message).not.toContain('secret-fixture');
  });

  it('does not echo unknown error bodies or HTML', () => {
    expect(providerErrorMessage(400, '{"error":{"message":"private-value"}}')).not.toContain('private-value');
    expect(providerErrorMessage(502, '<html>private-value</html>')).not.toContain('private-value');
  });
});
