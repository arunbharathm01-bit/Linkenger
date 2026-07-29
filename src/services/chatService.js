import {
  addDoc,
  arrayUnion,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  deleteDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';

function serializeReply(replyTo) {
  if (!replyTo) return null;
  return {
    id: replyTo.id,
    authorName: replyTo.authorName,
    text: replyTo.text || '',
  };
}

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
    replyTo: serializeReply(replyTo),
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
  await deleteDoc(doc(db, 'messages', messageId));
}

export async function hardDeleteMessage(messageId) {
  await deleteDoc(doc(db, 'messages', messageId));
}

function reactionMap(snapshot) {
  return snapshot.docs.reduce((result, item) => {
    const reaction = item.data();
    if (!result[reaction.emoji]) result[reaction.emoji] = [];
    result[reaction.emoji].push(reaction.uid);
    return result;
  }, {});
}

export function watchMessageReactions(messageId, callback) {
  if (!messageId) return () => {};
  return onSnapshot(collection(db, 'messages', messageId, 'reactions'), (snapshot) => callback(reactionMap(snapshot)));
}

export async function reactToMessage(roomId, messageId, emoji, uid, hasReacted = false) {
  const reactionRef = doc(db, 'messages', messageId, 'reactions', `${uid}_${emoji}`);
  if (hasReacted) {
    await deleteDoc(reactionRef);
    return;
  }
  await setDoc(reactionRef, { uid, emoji, roomId, createdAt: serverTimestamp() });
}

export async function markSeen(messageId, uid) {
  await updateDoc(doc(db, 'messages', messageId), {
    seenBy: arrayUnion(uid),
  });
}

export async function markPrivateMessageSeen(chatId, messageId, uid) {
  await updateDoc(doc(db, 'privateChats', chatId, 'messages', messageId), {
    seenBy: arrayUnion(uid),
  });
}

export async function setTyping(roomId, uid, profile, isTyping) {
  if (!roomId || !uid) return;
  await updateDoc(doc(db, 'rooms', roomId), {
    [`typing.${uid}`]: isTyping
      ? { uid, username: profile.username, at: Date.now() }
      : deleteField(),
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
  const members = [currentUser.uid, otherUser.uid].sort();
  const chatRef = doc(db, 'privateChats', members.join('_'));
  const direct = await getDoc(chatRef);
  if (direct.exists()) return chatRef.id;

  // Preserve conversations created before stable IDs were introduced.
  const q = query(collection(db, 'privateChats'), where('members', 'array-contains', currentUser.uid), limit(100));
  const snapshot = await getDocs(q);
  const existing = snapshot.docs.find((item) => item.data().members.includes(otherUser.uid));
  if (existing) return existing.id;

  await runTransaction(db, async (transaction) => {
    const chat = await transaction.get(chatRef);
    if (!chat.exists()) {
      transaction.set(chatRef, {
        members,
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
    }
  });
  return chatRef.id;
}

export async function sendPrivateMessage({ chatId, author, text, attachments = [], replyTo = null }) {
  await addDoc(collection(db, 'privateChats', chatId, 'messages'), {
    authorId: author.uid,
    authorName: author.displayName || author.username,
    authorPhoto: author.photoURL || '',
    authorRole: author.role || 'user',
    text: text.trim(),
    attachments,
    replyTo: serializeReply(replyTo),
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
  await deleteDoc(doc(db, 'privateChats', chatId, 'messages', messageId));
}

export function watchPrivateMessageReactions(chatId, messageId, callback) {
  if (!chatId || !messageId) return () => {};
  return onSnapshot(collection(db, 'privateChats', chatId, 'messages', messageId, 'reactions'), (snapshot) => callback(reactionMap(snapshot)));
}

export async function reactToPrivateMessage(chatId, messageId, emoji, uid, hasReacted = false) {
  const reactionRef = doc(db, 'privateChats', chatId, 'messages', messageId, 'reactions', `${uid}_${emoji}`);
  if (hasReacted) {
    await deleteDoc(reactionRef);
    return;
  }
  await setDoc(reactionRef, { uid, emoji, chatId, createdAt: serverTimestamp() });
}
