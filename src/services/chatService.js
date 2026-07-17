import {
  addDoc,
  arrayUnion,
  collection,
  getDocs,
  deleteDoc,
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

export function watchRoomMessages(roomId, callback, count = 60) {
  if (!roomId) return () => {};
  const q = query(
    collection(db, 'messages'),
    where('roomId', '==', roomId),
    orderBy('createdAt', 'desc'),
    limit(count),
  );
  return onSnapshot(q, (snapshot) => {
    callback(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })).reverse());
  });
}

export async function sendMessage({ roomId, author, text, attachments = [], replyTo = null }) {
  return addDoc(collection(db, 'messages'), {
    roomId,
    authorId: author.uid,
    authorName: author.displayName || author.username,
    authorPhoto: author.photoURL || '',
    authorRole: author.role || 'user',
    text: text.trim(),
    attachments,
    replyTo,
    reactions: {},
    seenBy: [author.uid],
    pinned: false,
    editedAt: null,
    deletedAt: null,
    createdAt: serverTimestamp(),
  });
}

export async function editMessage(messageId, text) {
  await updateDoc(doc(db, 'messages', messageId), {
    text: text.trim(),
    editedAt: serverTimestamp(),
  });
}

export async function deleteMessage(messageId) {
  await updateDoc(doc(db, 'messages', messageId), {
    text: '',
    attachments: [],
    deletedAt: serverTimestamp(),
  });
}

export async function hardDeleteMessage(messageId) {
  await deleteDoc(doc(db, 'messages', messageId));
}

export async function reactToMessage(messageId, emoji, uid) {
  await updateDoc(doc(db, 'messages', messageId), {
    [`reactions.${emoji}`]: arrayUnion(uid),
  });
}

export async function markSeen(messageId, uid) {
  await updateDoc(doc(db, 'messages', messageId), {
    seenBy: arrayUnion(uid),
  });
}

export async function setTyping(roomId, uid, profile, isTyping) {
  await updateDoc(doc(db, 'rooms', roomId), {
    [`typing.${uid}`]: isTyping
      ? { uid, username: profile.username, at: Date.now() }
      : null,
  });
}

export function watchPrivateChat(chatId, callback) {
  if (!chatId) return () => {};
  return onSnapshot(doc(db, 'privateChats', chatId), (snapshot) => {
    callback(snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null);
  });
}

export function watchPrivateChats(uid, callback) {
  if (!uid) return () => {};
  const q = query(collection(db, 'privateChats'), where('members', 'array-contains', uid), orderBy('updatedAt', 'desc'), limit(40));
  return onSnapshot(q, (snapshot) => {
    callback(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
  });
}

export function watchPrivateMessages(chatId, callback, count = 60) {
  if (!chatId) return () => {};
  const q = query(collection(db, 'privateChats', chatId, 'messages'), orderBy('createdAt', 'desc'), limit(count));
  return onSnapshot(q, (snapshot) => {
    callback(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })).reverse());
  });
}

export async function findOrCreatePrivateChat(currentUser, otherUser) {
  const q = query(collection(db, 'privateChats'), where('members', 'array-contains', currentUser.uid), limit(30));
  const snapshot = await getDocs(q);
  const existing = snapshot.docs.find((item) => item.data().members.includes(otherUser.uid));
  if (existing) return existing.id;

  const chat = await addDoc(collection(db, 'privateChats'), {
    members: [currentUser.uid, otherUser.uid],
    memberProfiles: {
      [currentUser.uid]: {
        uid: currentUser.uid,
        displayName: currentUser.displayName,
        username: currentUser.username,
        photoURL: currentUser.photoURL || '',
      },
      [otherUser.uid]: {
        uid: otherUser.uid,
        displayName: otherUser.displayName,
        username: otherUser.username,
        photoURL: otherUser.photoURL || '',
      },
    },
    lastMessage: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return chat.id;
}

export async function sendPrivateMessage({ chatId, author, text, attachments = [], replyTo = null }) {
  await addDoc(collection(db, 'privateChats', chatId, 'messages'), {
    authorId: author.uid,
    authorName: author.displayName || author.username,
    authorPhoto: author.photoURL || '',
    authorRole: author.role || 'user',
    text: text.trim(),
    attachments,
    replyTo,
    reactions: {},
    seenBy: [author.uid],
    editedAt: null,
    deletedAt: null,
    createdAt: serverTimestamp(),
  });
  await updateDoc(doc(db, 'privateChats', chatId), {
    lastMessage: text.trim() || `${attachments.length} attachment`,
    updatedAt: serverTimestamp(),
  });
}

export async function editPrivateMessage(chatId, messageId, text) {
  await updateDoc(doc(db, 'privateChats', chatId, 'messages', messageId), {
    text: text.trim(),
    editedAt: serverTimestamp(),
  });
}

export async function deletePrivateMessage(chatId, messageId) {
  await updateDoc(doc(db, 'privateChats', chatId, 'messages', messageId), {
    text: '',
    attachments: [],
    deletedAt: serverTimestamp(),
  });
}

export async function reactToPrivateMessage(chatId, messageId, emoji, uid) {
  await updateDoc(doc(db, 'privateChats', chatId, 'messages', messageId), {
    [`reactions.${emoji}`]: arrayUnion(uid),
  });
}
