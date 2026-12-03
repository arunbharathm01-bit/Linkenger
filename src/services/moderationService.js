import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';

export async function createUserReport({ reporterId, targetUid, reason, details = '' }) {
  if (!reporterId || !targetUid || reporterId === targetUid) {
    throw new Error('Choose another member to report.');
  }
  if (!reason?.trim()) throw new Error('Choose a report reason.');

  return addDoc(collection(db, 'reports'), {
    reporterId,
    targetUid,
    reason: reason.trim(),
    details: details.trim(),
    status: 'open',
    createdAt: serverTimestamp(),
  });
}
