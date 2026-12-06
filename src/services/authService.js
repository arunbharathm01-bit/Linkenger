import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  deleteUser,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateEmail,
  updateProfile as updateAuthProfile,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { ensureUserDocument, normalizeUsername, setPresence } from './userService';

async function setLocalPersistence() {
  // Popup auth avoids redirect/sessionStorage state restoration errors on mobile.
  await setPersistence(auth, browserLocalPersistence);
}

export async function signInWithGoogle() {
  await setLocalPersistence();
  const result = await signInWithPopup(auth, googleProvider);
  const profile = await ensureUserDocument(result.user);
  if (profile?.isBanned) {
    await signOut(auth);
    throw new Error('This account has been banned.');
  }
  return result.user;
}

export async function registerWithEmail({ email, password, username }) {
  await setLocalPersistence();
  const normalized = normalizeUsername(username);
  const result = await createUserWithEmailAndPassword(auth, email, password);
  try {
    await updateAuthProfile(result.user, { displayName: normalized });
    await ensureUserDocument(result.user, { username: normalized, strictUsername: true });
    return result.user;
  } catch (error) {
    if (error?.message === 'Username is already taken!') {
      await deleteUser(result.user).catch(() => {});
    }
    throw error;
  }
}

export async function loginWithEmail({ email, password }) {
  await setLocalPersistence();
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

export async function changeEmail(email) {
  if (!auth.currentUser) throw new Error('You must be signed in to change your email.');
  await updateEmail(auth.currentUser, email);
}

export async function deleteAccount() {
  if (!auth.currentUser) throw new Error('You must be signed in to delete this account.');
  await deleteUser(auth.currentUser);
}

export async function logout(uid) {
  await setPresence(uid, 'offline');
  await signOut(auth);
}
