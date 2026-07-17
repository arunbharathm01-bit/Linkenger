import { onAuthStateChanged } from 'firebase/auth';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { auth } from '../lib/firebase';
import { ensureUserDocument, setPresence, watchUser } from '../services/userService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unwatchProfile = () => {};
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      unwatchProfile();
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setLoading(false);
        return;
      }

      const ensured = await ensureUserDocument(user);
      if (ensured?.isBanned) {
        setProfile(ensured);
      }
      unwatchProfile = watchUser(user.uid, setProfile);
      setLoading(false);
    });

    return () => {
      unwatchProfile();
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!firebaseUser?.uid) return undefined;
    const onAway = () => setPresence(firebaseUser.uid, 'away');
    const onOnline = () => setPresence(firebaseUser.uid, 'online');
    const onLeave = () => setPresence(firebaseUser.uid, 'offline');
    window.addEventListener('blur', onAway);
    window.addEventListener('focus', onOnline);
    window.addEventListener('beforeunload', onLeave);
    return () => {
      window.removeEventListener('blur', onAway);
      window.removeEventListener('focus', onOnline);
      window.removeEventListener('beforeunload', onLeave);
    };
  }, [firebaseUser?.uid]);

  const value = useMemo(
    () => ({
      firebaseUser,
      user: profile,
      loading,
      isAuthenticated: Boolean(firebaseUser && profile && !profile.isBanned),
      isAdmin: profile?.role === 'admin',
      isModerator: ['admin', 'moderator'].includes(profile?.role),
    }),
    [firebaseUser, profile, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
