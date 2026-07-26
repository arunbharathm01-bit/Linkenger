import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';

function roomItems(snapshot) {
  return snapshot.docs
    .map((item) => ({ id: item.id, ...item.data() }))
    .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
}

export function watchRooms(callback) {
  const q = query(collection(db, 'rooms'), orderBy('createdAt', 'desc'), limit(50));
  return onSnapshot(q, (snapshot) => {
    callback(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
  });
}

export function watchPublicRooms(callback) {
  const q = query(collection(db, 'rooms'), where('visibility', '==', 'public'), limit(50));
  return onSnapshot(q, (snapshot) => {
    callback(roomItems(snapshot));
  });
}

export function watchAccessibleRooms(uid, callback) {
  if (!uid) {
    callback([]);
    return () => {};
  }

  let publicRooms = [];
  let memberRooms = [];
  const emit = () => {
    const rooms = new Map([...publicRooms, ...memberRooms].map((room) => [room.id, room]));
    callback([...rooms.values()].sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)));
  };
  const publicQuery = query(collection(db, 'rooms'), where('visibility', '==', 'public'), limit(50));
  const memberQuery = query(collection(db, 'rooms'), where('members', 'array-contains', uid), limit(50));
  const unsubscribePublic = onSnapshot(publicQuery, (snapshot) => {
    publicRooms = roomItems(snapshot);
    emit();
  });
  const unsubscribeMembers = onSnapshot(memberQuery, (snapshot) => {
    memberRooms = roomItems(snapshot);
    emit();
  });
  return () => {
    unsubscribePublic();
    unsubscribeMembers();
  };
}

export function watchRoom(roomId, callback) {
  if (!roomId) return () => {};
  return onSnapshot(doc(db, 'rooms', roomId), (snapshot) => {
    callback(snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null);
  });
}

export async function getRoom(roomId) {
  const snapshot = await getDoc(doc(db, 'rooms', roomId));
  return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
}

export async function createRoom({ owner, name, description, visibility = 'public', bannerURL = '' }) {
  const room = await addDoc(collection(db, 'rooms'), {
    name,
    description,
    visibility,
    bannerURL,
    ownerId: owner.uid,
    ownerName: owner.username || owner.displayName,
    moderators: [],
    members: [owner.uid],
    pinnedMessages: [],
    typing: {},
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await updateDoc(doc(db, 'users', owner.uid), { rooms: arrayUnion(room.id) });
  return room;
}

export async function joinRoom(roomId, uid) {
  await updateDoc(doc(db, 'rooms', roomId), { members: arrayUnion(uid) });
  await updateDoc(doc(db, 'users', uid), { rooms: arrayUnion(roomId) });
}

export async function leaveRoom(roomId, uid) {
  await updateDoc(doc(db, 'rooms', roomId), { members: arrayRemove(uid) });
  await updateDoc(doc(db, 'users', uid), { rooms: arrayRemove(roomId) });
}

export async function updateRoom(roomId, updates) {
  await updateDoc(doc(db, 'rooms', roomId), {
    ...updates,
    updatedAt: serverTimestamp(),
  });
}
