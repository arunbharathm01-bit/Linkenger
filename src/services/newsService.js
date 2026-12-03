import { addDoc, collection, deleteDoc, doc, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';

export const NEWS_REACTIONS = ['👍', '👎', '🩷', '😆'];

export function watchNews(callback, onError = console.error) {
  return onSnapshot(query(collection(db, 'news'), orderBy('createdAt', 'desc'), limit(40)), (snapshot) => {
    callback(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
  }, onError);
}

export async function postNews(author, body) {
  if (!author?.uid || !body?.trim()) throw new Error('Write an announcement before posting.');
  return addDoc(collection(db, 'news'), {
    authorId: author.uid,
    authorName: author.username || author.displayName,
    authorPhoto: author.photoURL || '',
    body: body.trim(),
    reactions: { '👍': 0, '👎': 0, '🩷': 0, '😆': 0 },
    createdAt: serverTimestamp(),
  });
}

export function watchNewsComments(newsId, callback, onError = console.error) {
  if (!newsId) return () => {};
  return onSnapshot(query(collection(db, 'news', newsId, 'comments'), orderBy('createdAt', 'asc'), limit(80)), (snapshot) => {
    callback(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
  }, onError);
}

export async function addNewsComment(newsId, author, text) {
  if (!newsId || !author?.uid || !text?.trim()) throw new Error('Write a comment before sending.');
  return addDoc(collection(db, 'news', newsId, 'comments'), {
    authorId: author.uid,
    authorName: author.username || author.displayName,
    authorPhoto: author.photoURL || '',
    text: text.trim(),
    createdAt: serverTimestamp(),
  });
}

export function watchNewsReactions(newsId, callback, onError = console.error) {
  if (!newsId) return () => {};
  return onSnapshot(collection(db, 'news', newsId, 'reactions'), (snapshot) => {
    callback(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
  }, onError);
}

// A reaction document is keyed by the reacting user id, so a user can only
// ever hold one of the four emojis. Setting a different emoji replaces it.
export function setNewsReaction(newsId, author, emoji) {
  if (!newsId || !author?.uid || !NEWS_REACTIONS.includes(emoji)) {
    return Promise.reject(new Error('Choose a reaction first.'));
  }
  return setDoc(doc(db, 'news', newsId, 'reactions', author.uid), {
    uid: author.uid,
    username: author.username || author.displayName || '',
    emoji,
    createdAt: serverTimestamp(),
  });
}

export function clearNewsReaction(newsId, uid) {
  if (!newsId || !uid) return Promise.resolve();
  return deleteDoc(doc(db, 'news', newsId, 'reactions', uid));
}

export function deleteNews(newsId) {
  if (!newsId) return Promise.resolve();
  return deleteDoc(doc(db, 'news', newsId));
}
