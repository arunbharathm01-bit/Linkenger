import {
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
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';

function serializeReply(replyTo) {
  if (!replyTo) return null;
  return {
    id: replyTo.id,
    authorName: replyTo.authorName,
    avatar: replyTo.avatar || replyTo.authorPhoto || '',
    text: replyTo.text || '',
  };
}

export function createClientMessageId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function messageData({ author, text, attachments, replyTo, clientMessageId, roomId, pinned = false }) {
  const username = author.username || author.displayName || '';
  const avatar = author.photoURL || '';
  const role = author.role || 'user';

  return {
    ...(roomId ? { roomId } : {}),
    // The short identity fields keep message documents easy to consume while
    // the author* fields preserve compatibility with existing room features.
    uid: author.uid,
    username,
    avatar,
    role,
    authorId: author.uid,
    authorName: author.displayName || username,
    authorPhoto: avatar,
    authorRole: role,
    text: text.trim(),
    attachments,
    replyTo: serializeReply(replyTo),
    reactions: {},
    seenBy: [author.uid],
    ...(roomId ? { pinned } : {}),
    editedAt: null,
    deletedAt: null,
    clientMessageId,
    createdAt: serverTimestamp(),
  };
}

function assertAuthenticatedAuthor(author) {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('You must be signed in before sending a message.');
  if (!author?.uid) throw new Error('Your profile is still loading. Try sending again in a moment.');
  if (currentUser.uid !== author.uid) throw new Error('Your sign-in changed. Please wait for your profile to refresh and try again.');
}

function validateOutgoingMessage({ roomId, author, text, attachments }) {
  assertAuthenticatedAuthor(author);
  if (roomId !== undefined && !roomId) throw new Error('Choose a room before sending a message.');
  if (typeof text !== 'string') throw new Error('Message text is invalid.');
  if (!Array.isArray(attachments)) throw new Error('Message attachments are invalid.');
  if (!text.trim() && !attachments.length) throw new Error('Write a message or add an attachment before sending.');
  if (text.trim().length > 2000) throw new Error('Messages are limited to 2,000 characters.');
  if (attachments.length > 4) throw new Error('You can send up to four attachments at once.');
}

export function messageWriteError(error) {
  const code = error?.code || '';
  if (code === 'permission-denied') return 'You do not have permission to send messages in this room.';
  if (code === 'unauthenticated') return 'Your session has expired. Please sign in again.';
  if (code === 'unavailable') return 'The chat service is unavailable. Check your connection and try again.';
  if (code === 'failed-precondition') return 'Chat is not ready yet. Please try again in a moment.';
  return error?.message || 'Failed to send message. Please try again.';
}

export function createOptimisticMessage({ roomId, author, text, attachments = [], replyTo = null }) {
  const clientMessageId = createClientMessageId();
  return {
    id: `local-${clientMessageId}`,
    clientMessageId,
    ...(roomId ? { roomId } : {}),
    uid: author.uid,
    username: author.username || author.displayName || '',
    avatar: author.photoURL || '',
    role: author.role || 'user',
    authorId: author.uid,
    authorName: author.displayName || author.username,
    authorPhoto: author.photoURL || '',
    authorRole: author.role || 'user',
    text: text.trim(),
    attachments,
    replyTo: serializeReply(replyTo),
    reactions: {},
    seenBy: [author.uid],
    ...(roomId ? { pinned: false } : {}),
    editedAt: null,
    deletedAt: null,
    createdAt: Timestamp.now(),
    pending: true,
    isOptimistic: true,
  };
}

export function watchRoomMessages(roomId, callback, count = 60, onError = console.error) {
  if (!roomId) return () => {};
  const q = query(
    collection(db, 'messages'),
    where('roomId', '==', roomId),
    orderBy('createdAt', 'desc'),
    limit(count),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      callback(snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data({ serverTimestamps: 'estimate' }),
        pending: item.metadata.hasPendingWrites,
      })).reverse());
    },
    onError,
  );
}

export async function sendMessage({ roomId, author, text, attachments = [], replyTo = null, clientMessageId = createClientMessageId() }) {
  validateOutgoingMessage({ roomId, author, text, attachments });
  try {
    const messageRef = doc(collection(db, 'messages'));
    await setDoc(messageRef, messageData({ roomId, author, text, attachments, replyTo, clientMessageId }));
    return messageRef;
  } catch (error) {
    console.error('Unable to send room message.', { roomId, code: error?.code, error });
    throw new Error(messageWriteError(error));
  }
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

export function watchPrivateMessages(chatId, callback, count = 60, onError = console.error) {
  if (!chatId) return () => {};
  const q = query(collection(db, 'privateChats', chatId, 'messages'), orderBy('createdAt', 'desc'), limit(count));
  return onSnapshot(
    q,
    (snapshot) => {
      callback(snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data({ serverTimestamps: 'estimate' }),
        pending: item.metadata.hasPendingWrites,
      })).reverse());
    },
    onError,
  );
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

export async function sendPrivateMessage({ chatId, author, text, attachments = [], replyTo = null, clientMessageId = createClientMessageId() }) {
  validateOutgoingMessage({ author, text, attachments });
  if (!chatId) throw new Error('Choose a conversation before sending a message.');
  try {
    const batch = writeBatch(db);
    const messageRef = doc(collection(db, 'privateChats', chatId, 'messages'));
    batch.set(messageRef, messageData({ author, text, attachments, replyTo, clientMessageId }));
    batch.update(doc(db, 'privateChats', chatId), {
      lastMessage: text.trim() || `${attachments.length} attachment`,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return messageRef;
  } catch (error) {
    console.error('Unable to send private message.', { chatId, code: error?.code, error });
    throw new Error(messageWriteError(error));
  }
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
