// Presence is derived from both the stored status and a fresh lastSeen value.
// Firestore timestamps, millisecond numbers, and Date instances are all
// accepted so the same helper can be used by every status indicator.
export const PRESENCE_HEARTBEAT_MS = 45 * 1000;
export const PRESENCE_STALE_MS = 2 * 60 * 1000;
export const PRESENCE_IDLE_MS = 5 * 60 * 1000;

const ACTIVE_STATUSES = new Set(['online', 'away', 'busy']);

export function timestampToMillis(value) {
  if (!value) return 0;
  if (typeof value === 'number') return value;
  if (value instanceof Date) return value.getTime();
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (typeof value.seconds === 'number') return value.seconds * 1000;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function isUserOnline(user, now = Date.now()) {
  if (!user || user.isBanned) return false;
  if (!ACTIVE_STATUSES.has(user.status)) return false;
  const lastSeen = timestampToMillis(user.lastSeen);
  if (!lastSeen) return false;
  return now - lastSeen <= PRESENCE_STALE_MS;
}

export function presenceStatus(user, now = Date.now()) {
  if (!isUserOnline(user, now)) return 'offline';
  return user.status === 'online' ? 'online' : user.status;
}
