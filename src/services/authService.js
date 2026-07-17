import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile as updateAuthProfile,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { ensureUserDocument, setPresence } from './userService';

export async function signInWithGoogle(remember = true) {
  await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
  const result = await signInWithPopup(auth, googleProvider);
  const profile = await ensureUserDocument(result.user);
  if (profile?.isBanned) {
    await signOut(auth);
    throw new Error('This account has been banned.');
  }
  return result.user;
}

export async function registerWithEmail({ email, password, displayName, remember = true }) {
  await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
  const result = await createUserWithEmailAndPassword(auth, email, password);
  await updateAuthProfile(result.user, { displayName });
  await ensureUserDocument(result.user, { displayName, username: displayName.toLowerCase().replace(/\s+/g, '') });
  return result.user;
}

export async function loginWithEmail({ email, password, remember = true }) {
  await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
  const result = await signInWithEmailAndPassword(auth, email, password);
  const profile = await ensureUserDocument(result.user);
  if (profile?.isBanned) {
    await signOut(auth);
    throw new Error('This account has been banned.');
  }
  return result.user;
}

export function resetPassword(email) {
  return sendPasswordResetEmail(auth, email);
}

export async function logout(uid) {
  await setPresence(uid, 'offline');
  await signOut(auth);
}
