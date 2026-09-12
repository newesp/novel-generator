import { describe, expect, it } from 'vitest';
import { canReuseAllowedSession } from './auth-session-policy';

describe('cloud auth session policy', () => {
  it('reuses an already allowed session when focus emits the same signed-in user again', () => {
    expect(canReuseAllowedSession('user-1', 'user-1')).toBe(true);
  });

  it('revalidates when the signed-in user changes', () => {
    expect(canReuseAllowedSession('user-1', 'user-2')).toBe(false);
  });
});
