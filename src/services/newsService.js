import { addDoc, collection, limit, onSnapshot, orderBy, query, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';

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
