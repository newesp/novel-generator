const sessionKeys = new Map<string, string>();

export function setSessionKey(profileId: string, apiKey: string): void {
  const value = apiKey.trim();
  if (value) sessionKeys.set(profileId, value);
  else sessionKeys.delete(profileId);
}

export function getSessionKey(profileId: string): string {
  return sessionKeys.get(profileId) ?? '';
}

export function deleteSessionKey(profileId: string): void {
  sessionKeys.delete(profileId);
}

export function clearSessionKeys(): void {
  sessionKeys.clear();
}
