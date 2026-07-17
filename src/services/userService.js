import {
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { MOCK_ADMIN_EMAILS } from '../config/admins';

export function makeUsername(user) {
  const source = user.displayName || user.email?.split('@')[0] || 'chatter';
  return source.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 18) || `user${Date.now()}`;
}

export async function ensureUserDocument(user, overrides = {}) {
  if (!user) return null;

  const ref = doc(db, 'users', user.uid);
  const snapshot = await getDoc(ref);
  const email = user.email?.toLowerCase() || '';
  const role = MOCK_ADMIN_EMAILS.includes(email) ? 'admin' : 'user';

  if (!snapshot.exists()) {
    const profile = {
      uid: user.uid,
      username: makeUsername(user),
      displayName: user.displayName || user.email?.split('@')[0] || 'New Chatter',
      email: user.email || '',
      photoURL: user.photoURL || '',
      coverURL: '',
      bio: 'Hey, I am using Chatsite.',
      role,
      status: 'online',
      isMuted: false,
      isBanned: false,
      createdAt: serverTimestamp(),
      lastSeen: serverTimestamp(),
      country: '',
      friends: [],
      blocked: [],
      rooms: [],
      theme: 'dark',
      notificationsEnabled: true,
      ...overrides,
    };
    await setDoc(ref, profile);
    return profile;
  }

  const updates = {
    status: 'online',
    lastSeen: serverTimestamp(),
    ...(role === 'admin' && snapshot.data().role !== 'admin' ? { role: 'admin' } : {}),
  };
  await updateDoc(ref, updates);
  return { ...snapshot.data(), ...updates };
}

export function watchUser(uid, callback) {
  if (!uid) return () => {};
  return onSnapshot(doc(db, 'users', uid), (snapshot) => {
    callback(snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null);
  });
}

export function watchUsers(callback, queryLimit = 80) {
  const q = query(collection(db, 'users'), orderBy('lastSeen', 'desc'), limit(queryLimit));
  return onSnapshot(q, (snapshot) => {
    callback(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
  });
}

export function watchOnlineUsers(callback) {
  const q = query(collection(db, 'users'), where('status', 'in', ['online', 'away', 'busy']));
  return onSnapshot(q, (snapshot) => {
    callback(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
  });
}

export async function updateProfile(uid, data) {
  await updateDoc(doc(db, 'users', uid), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function setPresence(uid, status) {
  if (!uid) return;
  await updateDoc(doc(db, 'users', uid), {
    status,
    lastSeen: serverTimestamp(),
  });
}

export async function adminUpdateUser(uid, updates) {
  await updateDoc(doc(db, 'users', uid), {
    ...updates,
    updatedAt: serverTimestamp(),
  });
}

export async function searchUsers(term) {
  const normalized = term.trim().toLowerCase();
  if (!normalized) return [];
  const q = query(
    collection(db, 'users'),
    where('username', '>=', normalized),
    where('username', '<=', `${normalized}\uf8ff`),
    limit(15),
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function blockUser(uid, blockedUid) {
  await updateDoc(doc(db, 'users', uid), { blocked: arrayUnion(blockedUid) });
}

export async function unblockUser(uid, blockedUid) {
  await updateDoc(doc(db, 'users', uid), { blocked: arrayRemove(blockedUid) });
}
