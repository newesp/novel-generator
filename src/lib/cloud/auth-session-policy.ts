export function canReuseAllowedSession(allowedUserId: string | null, nextUserId: string): boolean {
  return allowedUserId !== null && allowedUserId === nextUserId;
}
