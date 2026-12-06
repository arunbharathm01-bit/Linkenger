import {
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../lib/firebase';

export function friendRequestId(fromUid, toUid) {
  return `${fromUid}_${toUid}`;
}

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

export async function markNotificationRead(id) {
  await updateDoc(doc(db, 'notifications', id), { read: true, readAt: serverTimestamp() });
}

export async function clearNotifications(items = []) {
  const ids = [...new Set(items.map((item) => item?.id).filter(Boolean))];
  if (!ids.length) return;
  const batch = writeBatch(db);
  ids.forEach((id) => batch.delete(doc(db, 'notifications', id)));
  await batch.commit();
}

export async function sendFriendRequest(from, to) {
  if (!from?.uid || !to || from.uid === to) throw new Error('Choose another user to send a friend request.');

  const requestRef = doc(db, 'friendRequests', friendRequestId(from.uid, to));
  const reverseRef = doc(db, 'friendRequests', friendRequestId(to, from.uid));
  await runTransaction(db, async (transaction) => {
    const [existing, reverse] = await Promise.all([transaction.get(requestRef), transaction.get(reverseRef)]);
    if (existing.exists()) {
      if (existing.data().status === 'accepted') throw new Error('You are already friends.');
      if (existing.data().status === 'pending') throw new Error('A friend request is already pending.');
      throw new Error('That request was previously closed.');
    }
    if (reverse.exists() && reverse.data().status === 'pending') {
      throw new Error('This person has already sent you a friend request.');
    }

    transaction.set(requestRef, {
      from: from.uid,
      fromName: from.username || from.displayName,
      fromPhoto: from.photoURL || '',
      to,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
    transaction.set(doc(db, 'notifications', requestRef.id), {
      userId: to,
      type: 'friend-request',
      title: 'New friend request',
      body: `${from.username || from.displayName} wants to connect.`,
      entityId: requestRef.id,
      read: false,
      createdAt: serverTimestamp(),
    });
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

export function watchOutgoingFriendRequests(uid, callback) {
  if (!uid) return () => {};
  const q = query(
    collection(db, 'friendRequests'),
    where('from', '==', uid),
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

export function cancelFriendRequest(id) {
  return updateFriendRequest(id, 'cancelled');
}

export async function acceptFriendRequest(request) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', request.to), {
    friends: arrayUnion(request.from),
    lastFriendRequestId: request.id,
    lastFriendUid: request.from,
  });
  batch.update(doc(db, 'users', request.from), {
    friends: arrayUnion(request.to),
    lastFriendRequestId: request.id,
    lastFriendUid: request.to,
  });
  batch.update(doc(db, 'friendRequests', request.id), { status: 'accepted', updatedAt: serverTimestamp() });
  batch.delete(doc(db, 'notifications', request.id));
  await batch.commit();
}

export async function removeFriend(currentUid, friendUid) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', currentUid), { friends: arrayRemove(friendUid) });
  batch.update(doc(db, 'users', friendUid), { friends: arrayRemove(currentUid) });
  await batch.commit();
}
