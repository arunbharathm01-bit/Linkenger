import { onAuthStateChanged } from 'firebase/auth';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { auth } from '../lib/firebase';
import { isUserOnline, PRESENCE_HEARTBEAT_MS, PRESENCE_IDLE_MS } from '../lib/presence';
import { ensureUserDocument, setPresence, watchUser } from '../services/userService';
import { grantActiveMinuteReward } from '../services/progressService';
import { ensureMainRoomMembership } from '../services/roomService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const profileRef = useRef(profile);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    let unwatchProfile = () => {};
    let authEpoch = 0;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      const currentEpoch = ++authEpoch;
      unwatchProfile();
      unwatchProfile = () => {};
      setLoading(true);
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setLoading(false);
        return;
      }

      setProfile(null);
      try {
        const ensured = await ensureUserDocument(user);
        if (currentEpoch !== authEpoch) return;
        const nextProfile = { id: user.uid, ...ensured };
        if (ensured?.isBanned) {
          setProfile(nextProfile);
          setLoading(false);
          return;
        }
        setProfile(nextProfile);
        ensureMainRoomMembership(nextProfile).catch((error) => {
          console.error('Could not join the Main Room.', error);
        });
        unwatchProfile = watchUser(user.uid, setProfile);
      } catch (error) {
        if (currentEpoch !== authEpoch) return;
        console.error('Could not load the signed-in user profile.', error);
        setProfile(null);
      }
      setLoading(false);
    });

    return () => {
      authEpoch += 1;
      unwatchProfile();
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    const uid = profile?.uid;
    if (!uid || profile?.isBanned) return undefined;

    let disposed = false;
    let idle = false;
    let focused = document.hasFocus();
    let idleTimer;
    let lastStatus = '';
    let lastActivityAt = 0;

    const writePresence = (status, force = false) => {
      if (disposed || (!force && lastStatus === status)) return;
      lastStatus = status;
      setPresence(uid, status).catch((error) => {
        if (error?.code !== 'unavailable') console.error('Unable to update presence.', error);
      });
    };

    const scheduleIdle = () => {
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        if (document.visibilityState !== 'visible') return;
        idle = true;
        writePresence('away');
      }, PRESENCE_IDLE_MS);
    };

    const markActive = () => {
      if (document.visibilityState === 'hidden') return;
      focused = document.hasFocus();
      idle = false;
      writePresence(focused ? 'online' : 'away');
      scheduleIdle();
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        window.clearTimeout(idleTimer);
        writePresence('away');
        return;
      }
      markActive();
    };

    const handleBlur = () => {
      focused = false;
      window.clearTimeout(idleTimer);
      writePresence('away');
    };

    const handlePageHide = () => {
      window.clearTimeout(idleTimer);
      writePresence('offline');
    };

    const handleActivity = () => {
      const now = Date.now();
      if (now - lastActivityAt < 15000) return;
      lastActivityAt = now;
      markActive();
    };

    // The heartbeat refreshes lastSeen so other clients can detect a closed
    // tab even when the unload write never reaches Firestore.
    const heartbeat = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      writePresence(idle || !focused ? 'away' : 'online', true);
    }, PRESENCE_HEARTBEAT_MS);

    if (document.visibilityState === 'hidden') writePresence('away');
    else writePresence(focused ? 'online' : 'away');
    scheduleIdle();

    const activityEvents = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'];
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', markActive);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);
    activityEvents.forEach((eventName) => window.addEventListener(eventName, handleActivity, { passive: true }));

    return () => {
      disposed = true;
      window.clearInterval(heartbeat);
      window.clearTimeout(idleTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', markActive);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
      activityEvents.forEach((eventName) => window.removeEventListener(eventName, handleActivity));
    };
  }, [profile?.uid, profile?.isBanned]);

  // Silent active-minute wallet rewards. Nothing is granted while the tab is
  // hidden, unfocused, or the stored presence is offline/stale.
  useEffect(() => {
    const uid = profile?.uid;
    if (!uid || profile?.isBanned) return undefined;
    const id = window.setInterval(() => {
      if (document.visibilityState !== 'visible' || !document.hasFocus()) return;
      const current = profileRef.current;
      if (!isUserOnline(current) || current?.status !== 'online') return;
      grantActiveMinuteReward(uid).catch((error) => {
        if (error?.code !== 'unavailable') console.error('Unable to grant active-minute wallet rewards.', error);
      });
    }, 60 * 1000);
    return () => window.clearInterval(id);
  }, [profile?.uid, profile?.isBanned]);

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
