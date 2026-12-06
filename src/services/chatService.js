import {
  arrayUnion,
  collection,
  deleteField,
  doc,
  getDoc,
  deleteDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { awardRoomMessageXp } from './progressService';

function serializeReply(replyTo) {
  if (!replyTo) return null;
  return {
    id: replyTo.id,
    authorName: replyTo.authorName,
    avatar: replyTo.avatar || replyTo.authorPhoto || '',
    text: replyTo.text || (replyTo.type === 'audio' ? 'Voice message' : ''),
  };
}

export function createClientMessageId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function uniqueById(items) {
  return [...new Map(items.map((item) => [item.id || item.uid, item])).values()];
}

function messageData({ author, text, attachments, replyTo, clientMessageId, roomId, pinned = false, audio = null }) {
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
    seenBy: [author.uid],
    ...(audio ? {
      type: 'audio',
      audioUrl: audio.audioUrl,
      durationSec: audio.durationSec,
      fileSize: audio.fileSize,
    } : {}),
    ...(roomId ? { pinned } : {}),
    editedAt: null,
    deletedAt: null,
    clientMessageId,
    createdAt: serverTimestamp(),
    // Main-room history intentionally expires after ten hours.  Firestore's
    // server timestamp remains the source of truth for ordering; the expiry is
    // an explicit timestamp so the scheduled cleanup can batch-delete it.
    ...(roomId ? { expiresAt: Timestamp.fromMillis(Date.now() + 10 * 60 * 60 * 1000) } : {}),
  };
}

function assertAuthenticatedAuthor(author) {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('You must be signed in before sending a message.');
  if (!author?.uid) throw new Error('Your profile is still loading. Try sending again in a moment.');
  if (currentUser.uid !== author.uid) throw new Error('Your sign-in changed. Please wait for your profile to refresh and try again.');
}

function validateOutgoingMessage({ roomId, author, text, attachments, audio }) {
  assertAuthenticatedAuthor(author);
  if (roomId !== undefined && !roomId) throw new Error('Choose a room before sending a message.');
  if (typeof text !== 'string') throw new Error('Message text is invalid.');
  if (!Array.isArray(attachments)) throw new Error('Message attachments are invalid.');
  if (!text.trim() && !attachments.length && !audio?.audioUrl) throw new Error('Write a message or add an attachment before sending.');
  if (text.trim().length > 2000) throw new Error('Messages are limited to 2,000 characters.');
  if (attachments.length > 4) throw new Error('You can send up to four attachments at once.');
  if (audio && (!audio.audioUrl || !Number.isFinite(Number(audio.durationSec)))) throw new Error('The voice message is invalid.');
  if (audio && Number(audio.fileSize) > 5 * 1024 * 1024) throw new Error('Voice messages are limited to 5 MB.');
}

export function messageWriteError(error) {
  const code = error?.code || '';
  if (code === 'permission-denied') return 'You do not have permission to send messages in this room.';
  if (code === 'unauthenticated') return 'Your session has expired. Please sign in again.';
  if (code === 'unavailable') return 'The chat service is unavailable. Check your connection and try again.';
  if (code === 'failed-precondition') return 'Chat is not ready yet. Please try again in a moment.';
  return error?.message || 'Failed to send message. Please try again.';
}

export function createOptimisticMessage({ roomId, author, text, attachments = [], replyTo = null, audio = null }) {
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
    seenBy: [author.uid],
    ...(audio ? {
      type: 'audio',
      audioUrl: audio.audioUrl,
      durationSec: audio.durationSec,
      fileSize: audio.fileSize,
    } : {}),
    ...(roomId ? { pinned: false } : {}),
    editedAt: null,
    deletedAt: null,
    createdAt: Timestamp.now(),
    ...(roomId ? { expiresAt: Timestamp.fromMillis(Date.now() + 10 * 60 * 60 * 1000) } : {}),
    pending: true,
    isOptimistic: true,
  };
}

export function watchRoomMessages(roomId, callback, count = 100, onError = console.error) {
  if (!roomId) return () => {};
  const q = query(
    collection(db, 'rooms', roomId, 'messages'),
    orderBy('createdAt', 'desc'),
    limit(count),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const cutoff = Date.now() - 10 * 60 * 60 * 1000;
      const messages = uniqueById(snapshot.docs
        .map((item) => ({
          id: item.id,
          ...item.data({ serverTimestamps: 'estimate' }),
          pending: item.metadata.hasPendingWrites,
        }))
        .filter((message) => {
          const createdAt = message.createdAt?.toMillis?.() || Date.now();
          const expiresAt = message.expiresAt?.toMillis?.();
          return createdAt >= cutoff && (!expiresAt || expiresAt > Date.now());
        }));
      callback(messages.reverse());
    },
    onError,
  );
}

const messageWrites = new Map();

export async function sendMessage({ roomId, author, text, attachments = [], replyTo = null, audio = null, clientMessageId = createClientMessageId() }) {
  validateOutgoingMessage({ roomId, author, text, attachments, audio });
  if (messageWrites.has(clientMessageId)) return messageWrites.get(clientMessageId);

  const write = (async () => {
    try {
      // The client message id doubles as the document id, making retries and
      // double-submits idempotent instead of creating a second message.
      const messageRef = doc(db, 'rooms', roomId, 'messages', clientMessageId);
      await setDoc(
        messageRef,
        messageData({ roomId, author, text, attachments, replyTo, clientMessageId, audio }),
        { merge: true },
      );
      // Room messages are the only XP source. Never decrement on deletion.
      awardRoomMessageXp(author.uid);
      return messageRef;
    } catch (error) {
      console.error('Unable to send room message.', { roomId, code: error?.code, error });
      throw new Error(messageWriteError(error));
    } finally {
      messageWrites.delete(clientMessageId);
    }
  })();

  messageWrites.set(clientMessageId, write);
  return write;
}

export async function editMessage(roomId, messageId, text) {
  await updateDoc(doc(db, 'rooms', roomId, 'messages', messageId), {
    text: text.trim(),
    editedAt: serverTimestamp(),
  });
}

export async function deleteMessage(roomId, messageId) {
  await deleteDoc(doc(db, 'rooms', roomId, 'messages', messageId));
}

export async function markSeen(roomId, messageId, uid) {
  await updateDoc(doc(db, 'rooms', roomId, 'messages', messageId), {
    seenBy: arrayUnion(uid),
  });
}

export async function markPrivateMessageSeen(chatId, messageId, uid) {
  await updateDoc(doc(db, 'dms', chatId, 'messages', messageId), {
    seenBy: arrayUnion(uid),
  });
}

export async function markPrivateChatRead(chatId, uid, count = 50) {
  if (!chatId || !uid) return;
  const snapshot = await getDocs(query(
    collection(db, 'dms', chatId, 'messages'),
    orderBy('createdAt', 'desc'),
    limit(count),
  ));
  const batch = writeBatch(db);
  let pending = 0;
  snapshot.docs.forEach((item) => {
    const message = item.data();
    if ((message.uid || message.authorId) !== uid && !message.seenBy?.includes(uid)) {
      batch.update(item.ref, { seenBy: arrayUnion(uid) });
      pending += 1;
    }
  });
  if (pending) await batch.commit();
}

export async function setTyping(roomId, uid, profile, isTyping) {
  if (!roomId || !uid) return;
  await updateDoc(doc(db, 'rooms', roomId), {
    [`typing.${uid}`]: isTyping
      ? { uid, username: profile.username, at: Date.now() }
      : deleteField(),
  });
}

export function watchPrivateChat(chatId, callback, onError = console.error) {
  if (!chatId) return () => {};
  return onSnapshot(doc(db, 'dms', chatId), (snapshot) => {
    callback(snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null);
  }, onError);
}

export function watchPrivateChats(uid, callback, onError = console.error) {
  if (!uid) return () => {};
  const q = query(collection(db, 'dms'), where('members', 'array-contains', uid), orderBy('updatedAt', 'desc'), limit(40));
  return onSnapshot(q, (snapshot) => {
    callback(uniqueById(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))));
  }, onError);
}

export function watchPrivateMessages(chatId, callback, count = 60, onError = console.error) {
  if (!chatId) return () => {};
  const q = query(collection(db, 'dms', chatId, 'messages'), orderBy('createdAt', 'desc'), limit(count));
  return onSnapshot(
    q,
    (snapshot) => {
      callback(uniqueById(snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data({ serverTimestamps: 'estimate' }),
        pending: item.metadata.hasPendingWrites,
      }))).reverse());
    },
    onError,
  );
}

const privateChatRequests = new Map();

export function findOrCreatePrivateChat(currentUser, otherUser) {
  if (!currentUser?.uid || !otherUser?.uid) return Promise.reject(new Error('Choose a user to message.'));
  const members = [currentUser.uid, otherUser.uid].sort();
  const chatId = members.join('_');
  if (privateChatRequests.has(chatId)) return privateChatRequests.get(chatId);

  const request = (async () => {
    const chatRef = doc(db, 'dms', chatId);
    const direct = await getDoc(chatRef);
    if (!direct.exists()) {
      // Initialise the deterministic dms/{sortedUid1_uid2} document before a
      // listener attaches.  This prevents the transient empty/blank DM screen.
      await setDoc(chatRef, {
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
        }, { merge: true });
    }
    return chatRef.id;
  })().finally(() => privateChatRequests.delete(chatId));

  privateChatRequests.set(chatId, request);
  return request;
}

export async function sendPrivateMessage({ chatId, author, text, attachments = [], replyTo = null, audio = null, clientMessageId = createClientMessageId() }) {
  validateOutgoingMessage({ author, text, attachments, audio });
  if (!chatId) throw new Error('Choose a conversation before sending a message.');
  if (messageWrites.has(clientMessageId)) return messageWrites.get(clientMessageId);

  const write = (async () => {
    try {
      const batch = writeBatch(db);
      // Deterministic message ids keep retries and rapid double-taps idempotent.
      const messageRef = doc(db, 'dms', chatId, 'messages', clientMessageId);
      batch.set(messageRef, messageData({ author, text, attachments, replyTo, clientMessageId, audio }), { merge: true });
      batch.update(doc(db, 'dms', chatId), {
        lastMessage: text.trim() || (audio ? 'Voice message' : `${attachments.length} attachment`),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return messageRef;
    } catch (error) {
      console.error('Unable to send private message.', { chatId, code: error?.code, error });
      throw new Error(messageWriteError(error));
    } finally {
      messageWrites.delete(clientMessageId);
    }
  })();

  messageWrites.set(clientMessageId, write);
  return write;
}

export async function editPrivateMessage(chatId, messageId, text) {
  await updateDoc(doc(db, 'dms', chatId, 'messages', messageId), {
    text: text.trim(),
    editedAt: serverTimestamp(),
  });
}

export async function deletePrivateMessage(chatId, messageId) {
  await deleteDoc(doc(db, 'dms', chatId, 'messages', messageId));
}
