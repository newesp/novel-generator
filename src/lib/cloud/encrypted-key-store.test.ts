import { describe, expect, it } from 'vitest';
import { decryptApiKey, encryptApiKey } from './encrypted-key-store';

describe('encrypted local API key', () => {
  it('round-trips only with the same password, user, and profile', async () => {
    const encrypted = await encryptApiKey('unlock password', 'user-a', 'profile-a', 'sk-secret');
    expect(JSON.stringify(encrypted)).not.toContain('sk-secret');
    await expect(decryptApiKey(encrypted, 'unlock password', 'user-a', 'profile-a')).resolves.toBe('sk-secret');
    await expect(decryptApiKey(encrypted, 'wrong password', 'user-a', 'profile-a')).rejects.toThrow();
    await expect(decryptApiKey(encrypted, 'unlock password', 'user-b', 'profile-a')).rejects.toThrow();
  });
});
