import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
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
  writeBatch,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { MOCK_ADMIN_EMAILS } from '../config/admins';

export function makeUsername(user) {
  const source = user.displayName || user.email?.split('@')[0] || 'chatter';
  return source.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 18) || `user${Date.now()}`;
}

function publicProfile(profile) {
  return {
    uid: profile.uid,
    username: profile.username,
    displayName: profile.displayName,
    photoURL: profile.photoURL || '',
    coverURL: profile.coverURL || '',
    bio: profile.bio || '',
    role: profile.role || 'user',
    status: profile.status || 'offline',
    country: profile.country || '',
    createdAt: profile.createdAt || serverTimestamp(),
    lastSeen: profile.lastSeen || serverTimestamp(),
    level: Math.max(0, Math.floor((Number(profile.xp) || 0) / 10)),
  };
}

function publicProfileUpdates(data) {
  const keys = ['username', 'displayName', 'photoURL', 'coverURL', 'bio', 'status', 'country', 'level'];
  return Object.fromEntries(keys.filter((key) => key in data).map((key) => [key, data[key]]));
}

export async function ensureUserDocument(user, overrides = {}) {
  if (!user) return null;

  const ref = doc(db, 'users', user.uid);
  const snapshot = await getDoc(ref);
  const email = user.email?.toLowerCase() || '';
  const role = user.emailVerified && MOCK_ADMIN_EMAILS.includes(email) ? 'admin' : 'user';

  if (!snapshot.exists()) {
    const profile = {
      uid: user.uid,
      username: makeUsername(user),
      displayName: user.displayName || user.email?.split('@')[0] || 'New Chatter',
      email: user.email || '',
      photoURL: user.photoURL || '',
      coverURL: '',
      bio: 'Hey, I am using Linkenger.',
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
      xp: 0,
      xpByDay: {},
      diamonds: 0,
      gold: 0,
      ...overrides,
    };
    const batch = writeBatch(db);
    batch.set(ref, profile);
    batch.set(doc(db, 'publicUsers', user.uid), publicProfile(profile));
    await batch.commit();
    return profile;
  }

  const updates = {
    status: 'online',
    lastSeen: serverTimestamp(),
    ...(role === 'admin' && snapshot.data().role !== 'admin' ? { role: 'admin' } : {}),
  };
  const nextProfile = { ...snapshot.data(), ...updates };
  const batch = writeBatch(db);
  batch.update(ref, updates);
  batch.set(doc(db, 'publicUsers', user.uid), publicProfile(nextProfile), { merge: true });
  await batch.commit();
  return nextProfile;
}

function uniqueById(items) {
  return [...new Map(items.map((item) => [item.id || item.uid, item])).values()];
}

export function watchUser(uid, callback) {
  if (!uid) return () => {};
  return onSnapshot(doc(db, 'users', uid), (snapshot) => {
    callback(snapshot.exists() ? { id: snapshot.id, ...snapshot.data({ serverTimestamps: 'estimate' }) } : null);
  });
}

export function watchUsers(callback, queryLimit = 80) {
  const q = query(collection(db, 'users'), orderBy('lastSeen', 'desc'), limit(queryLimit));
  return onSnapshot(q, (snapshot) => {
    callback(uniqueById(snapshot.docs.map((item) => ({ id: item.id, ...item.data({ serverTimestamps: 'estimate' }) }))));
  });
}

export function watchPublicUser(uid, callback) {
  if (!uid) return () => {};
  return onSnapshot(doc(db, 'publicUsers', uid), (snapshot) => {
    callback(snapshot.exists() ? { id: snapshot.id, ...snapshot.data({ serverTimestamps: 'estimate' }) } : null);
  });
}

export function watchOnlineUsers(callback) {
  // The users drawer needs the complete directory so offline members can be
  // listed below the online groups. Online state is derived with isUserOnline.
  const q = query(collection(db, 'publicUsers'), limit(200));
  return onSnapshot(q, (snapshot) => {
    callback(uniqueById(snapshot.docs.map((item) => ({ id: item.id, ...item.data({ serverTimestamps: 'estimate' }) }))));
  });
}

export async function updateProfile(uid, data) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid), { ...data, updatedAt: serverTimestamp() });
  const publicUpdates = publicProfileUpdates(data);
  if (Object.keys(publicUpdates).length) {
    batch.update(doc(db, 'publicUsers', uid), { ...publicUpdates, updatedAt: serverTimestamp() });
  }
  await batch.commit();
}

export async function setPresence(uid, status) {
  if (!uid) return;
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid), { status, lastSeen: serverTimestamp() });
  batch.update(doc(db, 'publicUsers', uid), { status, lastSeen: serverTimestamp() });
  await batch.commit();
}

export async function adminUpdateUser(uid, updates) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid), { ...updates, updatedAt: serverTimestamp() });
  const publicUpdates = { ...publicProfileUpdates(updates), ...(updates.role ? { role: updates.role } : {}) };
  if (Object.keys(publicUpdates).length) {
    batch.update(doc(db, 'publicUsers', uid), { ...publicUpdates, updatedAt: serverTimestamp() });
  }
  await batch.commit();
}

export async function fetchUsersByIds(uids = []) {
  const unique = [...new Set(uids.filter(Boolean))];
  if (!unique.length) return [];
  const profiles = await Promise.all(
    unique.map(async (uid) => {
      const snapshot = await getDoc(doc(db, 'publicUsers', uid));
      return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
    }),
  );
  return profiles.filter(Boolean);
}

export async function searchUsers(term) {
  const normalized = term.trim().toLowerCase();
  if (!normalized) return [];
  const q = query(
    collection(db, 'publicUsers'),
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

export function watchIgnoredUsers(uid, callback, onError = console.error) {
  if (!uid) return () => {};
  return onSnapshot(collection(db, 'users', uid, 'ignored'), (snapshot) => {
    callback(snapshot.docs.map((item) => item.id));
  }, onError);
}

export async function setUserIgnored(uid, targetUid, ignored) {
  if (!uid || !targetUid || uid === targetUid) throw new Error('Choose another member.');
  const ignoredRef = doc(db, 'users', uid, 'ignored', targetUid);
  if (ignored) {
    await setDoc(ignoredRef, { uid: targetUid, createdAt: serverTimestamp() });
    return;
  }
  await deleteDoc(ignoredRef);
}

export function watchProfileLikes(targetUid, callback, onError = console.error) {
  if (!targetUid) return () => {};
  return onSnapshot(collection(db, 'profileLikes', targetUid, 'users'), (snapshot) => {
    callback(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
  }, onError);
}

export async function setProfileLike(targetUid, likerUid, liked) {
  if (!targetUid || !likerUid || targetUid === likerUid) {
    throw new Error('You cannot like your own profile.');
  }
  const likeRef = doc(db, 'profileLikes', targetUid, 'users', likerUid);
  if (liked) {
    await setDoc(likeRef, { uid: likerUid, createdAt: serverTimestamp() });
    return;
  }
  await deleteDoc(likeRef);
}
