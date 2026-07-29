import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';

export const MAIN_ROOM_ID = 'main';

function roomItems(snapshot) {
  return snapshot.docs
    .map((item) => ({ id: item.id, ...item.data() }))
    .filter((room) => room.name?.toLowerCase() !== 'lobby')
    .sort((a, b) => {
      if (a.id === MAIN_ROOM_ID) return -1;
      if (b.id === MAIN_ROOM_ID) return 1;
      if (Boolean(a.isPinned) !== Boolean(b.isPinned)) return a.isPinned ? -1 : 1;
      return (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0);
    });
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
    callback([...rooms.values()].sort((a, b) => {
      if (a.id === MAIN_ROOM_ID) return -1;
      if (b.id === MAIN_ROOM_ID) return 1;
      if (Boolean(a.isPinned) !== Boolean(b.isPinned)) return a.isPinned ? -1 : 1;
      return (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0);
    }));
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
    const room = snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
    callback(room?.name?.toLowerCase() === 'lobby' ? null : room);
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
    isPinned: false,
    pinnedMessages: [],
    typing: {},
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await updateDoc(doc(db, 'users', owner.uid), { rooms: arrayUnion(room.id) });
  return room;
}

export async function ensureMainRoomMembership(user) {
  if (!user?.uid) return null;

  const roomRef = doc(db, 'rooms', MAIN_ROOM_ID);
  let snapshot = await getDoc(roomRef);
  if (!snapshot.exists()) {
    if (user.role !== 'admin') return null;
    await setDoc(roomRef, {
      name: 'Main Room',
      description: 'The shared room for everyone on Linkenger.',
      visibility: 'public',
      bannerURL: '',
      ownerId: user.uid,
      ownerName: user.username || user.displayName,
      moderators: [],
      members: [user.uid],
      isPinned: true,
      pinnedMessages: [],
      typing: {},
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    snapshot = await getDoc(roomRef);
  }

  const mainRoom = snapshot.data();
  const needsRoomMembership = !mainRoom.members?.includes(user.uid);
  const needsUserMembership = !user.rooms?.includes(MAIN_ROOM_ID);
  if (needsRoomMembership || needsUserMembership) {
    const batch = writeBatch(db);
    if (needsRoomMembership) batch.update(roomRef, { members: arrayUnion(user.uid) });
    if (needsUserMembership) batch.update(doc(db, 'users', user.uid), { rooms: arrayUnion(MAIN_ROOM_ID) });
    await batch.commit();
  }

  return { id: MAIN_ROOM_ID, ...mainRoom };
}

export async function joinRoom(roomId, uid) {
  await updateDoc(doc(db, 'rooms', roomId), { members: arrayUnion(uid) });
  await updateDoc(doc(db, 'users', uid), { rooms: arrayUnion(roomId) });
}

export async function leaveRoom(roomId, uid) {
  if (roomId === MAIN_ROOM_ID) throw new Error('Main Room is permanent and cannot be left.');
  await updateDoc(doc(db, 'rooms', roomId), { members: arrayRemove(uid) });
  await updateDoc(doc(db, 'users', uid), { rooms: arrayRemove(roomId) });
}

export async function updateRoom(roomId, updates) {
  await updateDoc(doc(db, 'rooms', roomId), {
    ...updates,
    updatedAt: serverTimestamp(),
  });
}

export async function setRoomPinned(roomId, isPinned) {
  await updateRoom(roomId, { isPinned });
}

export async function deleteRoom(roomId) {
  if (roomId === MAIN_ROOM_ID) throw new Error('Main Room cannot be deleted.');
  await deleteDoc(doc(db, 'rooms', roomId));
}
