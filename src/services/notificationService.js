import {
  addDoc,
  arrayUnion,
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';

export function watchNotifications(uid, callback) {
  if (!uid) return () => {};
  const q = query(
    collection(db, 'notifications'),
    where('userId', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(40),
  );
  return onSnapshot(q, (snapshot) => {
    callback(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
  });
}

export async function createNotification(payload) {
  await addDoc(collection(db, 'notifications'), {
    read: false,
    createdAt: serverTimestamp(),
    ...payload,
  });
}

export async function markNotificationRead(id) {
  await updateDoc(doc(db, 'notifications', id), { read: true, readAt: serverTimestamp() });
}

export async function sendFriendRequest(from, to) {
  const request = await addDoc(collection(db, 'friendRequests'), {
    from: from.uid,
    fromName: from.username || from.displayName,
    fromPhoto: from.photoURL || '',
    to,
    status: 'pending',
    createdAt: serverTimestamp(),
  });
  await createNotification({
    userId: to,
    type: 'friend-request',
    title: 'New friend request',
    body: `${from.username || from.displayName} wants to connect.`,
    entityId: request.id,
  });
}

export function watchFriendRequests(uid, callback) {
  if (!uid) return () => {};
  const q = query(
    collection(db, 'friendRequests'),
    where('to', '==', uid),
    where('status', '==', 'pending'),
    orderBy('createdAt', 'desc'),
  );
  return onSnapshot(q, (snapshot) => {
    callback(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
  });
}

export async function updateFriendRequest(id, status) {
  await updateDoc(doc(db, 'friendRequests', id), { status, updatedAt: serverTimestamp() });
}

export async function acceptFriendRequest(request) {
  await updateDoc(doc(db, 'users', request.to), { friends: arrayUnion(request.from) });
  await updateDoc(doc(db, 'users', request.from), { friends: arrayUnion(request.to) });
  await updateFriendRequest(request.id, 'accepted');
}
