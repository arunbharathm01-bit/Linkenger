const STORAGE_KEY = 'linkenger-private-threads';
const MAX_THREADS = 40;

function storageKey(uid) {
  return uid ? `${STORAGE_KEY}-${uid}` : STORAGE_KEY;
}

function safeRead(uid) {
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey(uid)) || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item?.id && item?.contact?.uid);
  } catch {
    return [];
  }
}

function timestampMs(value) {
  if (typeof value === 'number') return value;
  if (value?.toMillis) return value.toMillis();
  if (value?.toDate) return value.toDate().getTime();
  if (value instanceof Date) return value.getTime();
  return 0;
}

export function readPrivateThreads(uid) {
  return safeRead(uid)
    .map((item) => ({
      ...item,
      updatedAt: timestampMs(item.updatedAt),
      contact: {
        uid: item.contact.uid,
        username: item.contact.username || item.contact.displayName || 'Member',
        displayName: item.contact.displayName || item.contact.username || 'Member',
        photoURL: item.contact.photoURL || '',
        status: item.contact.status || 'offline',
        lastSeen: item.contact.lastSeen,
      },
    }))
    .sort((first, second) => second.updatedAt - first.updatedAt);
}

export function rememberPrivateThread(uid, { id, contact, lastMessage = '', updatedAt = Date.now() } = {}) {
  if (!uid || !id || !contact?.uid) return;
  try {
    const thread = {
      id,
      contact: {
        uid: contact.uid,
        username: contact.username || contact.displayName || 'Member',
        displayName: contact.displayName || contact.username || 'Member',
        photoURL: contact.photoURL || '',
        status: contact.status || 'offline',
        lastSeen: contact.lastSeen,
      },
      lastMessage: lastMessage || '',
      updatedAt: timestampMs(updatedAt) || Date.now(),
    };
    const next = [thread, ...readPrivateThreads(uid).filter((item) => item.id !== id)]
      .sort((first, second) => second.updatedAt - first.updatedAt)
      .slice(0, MAX_THREADS);
    localStorage.setItem(storageKey(uid), JSON.stringify(next));
  } catch {
    // Private thread caching is best-effort and never blocks opening a chat.
  }
}

export function forgetPrivateThreads(uid, ids = []) {
  if (!uid) return;
  const removed = new Set(ids.filter(Boolean));
  if (!removed.size) return;
  try {
    const next = readPrivateThreads(uid).filter((item) => !removed.has(item.id));
    localStorage.setItem(storageKey(uid), JSON.stringify(next));
  } catch {
    // Ignore storage failures.
  }
}

export function privateThreadTimestamp(value) {
  return timestampMs(value);
}
