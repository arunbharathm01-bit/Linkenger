import {
  doc,
  increment,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../lib/firebase';

export const XP_STEP = 10;
export const DIAMONDS_PER_MINUTE = 1;
export const GOLD_PER_MINUTE = 10;

// Level L requires the cumulative total of 10 + 20 + ... + 10*L XP.
// Level 0 is the starting level; Level 1 needs 10 XP, Level 2 needs 30 XP, etc.
export function xpProgress(totalXp) {
  const value = Math.max(0, Number(totalXp) || 0);
  let level = 0;
  let spent = 0;
  while (spent + XP_STEP * (level + 1) <= value) {
    spent += XP_STEP * (level + 1);
    level += 1;
  }
  const currentLevelXp = value - spent;
  const xpNeededForNextLevel = XP_STEP * (level + 1);
  return {
    level,
    currentLevelXp,
    xpNeededForNextLevel,
    progress: currentLevelXp,
    required: xpNeededForNextLevel,
    percent: (currentLevelXp / xpNeededForNextLevel) * 100,
    total: value,
  };
}

export function levelFromXp(totalXp) {
  return xpProgress(totalXp).level;
}

export function xpDayKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function sumXpSince(xpByDay, days) {
  if (!xpByDay || typeof xpByDay !== 'object') return 0;
  const now = new Date();
  let total = 0;
  for (let offset = 0; offset < days; offset += 1) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    total += Number(xpByDay[xpDayKey(day)]) || 0;
  }
  return total;
}

export function xpStats(user) {
  const total = Math.max(0, Number(user?.xp) || 0);
  const progress = xpProgress(total);
  return {
    ...progress,
    total,
    weekly: Math.min(total, sumXpSince(user?.xpByDay, 7)),
    monthly: Math.min(total, sumXpSince(user?.xpByDay, 30)),
  };
}

// Room messages are the only XP source. DMs never call this helper, and
// deleting a message never removes XP that was already granted.
export async function awardRoomMessageXp(uid) {
  if (!uid) return;
  const userRef = doc(db, 'users', uid);
  const publicRef = doc(db, 'publicUsers', uid);

  try {
    await runTransaction(db, async (transaction) => {
      const [userSnapshot, publicSnapshot] = await Promise.all([
        transaction.get(userRef),
        transaction.get(publicRef),
      ]);
      if (!userSnapshot.exists()) return;

      const data = userSnapshot.data();
      const nextXp = Math.max(0, Number(data.xp) || 0) + 1;
      const xpByDay = { ...(data.xpByDay || {}) };
      const key = xpDayKey();
      xpByDay[key] = Math.max(0, Number(xpByDay[key]) || 0) + 1;

      // Keep the daily map bounded without affecting the rolling windows.
      const keys = Object.keys(xpByDay).sort();
      while (keys.length > 60) delete xpByDay[keys.shift()];

      transaction.update(userRef, {
        xp: nextXp,
        xpByDay,
        progressUpdatedAt: serverTimestamp(),
      });

      const nextLevel = levelFromXp(nextXp);
      if (publicSnapshot.exists() && publicSnapshot.data().level !== nextLevel) {
        transaction.update(publicRef, { level: nextLevel });
      }
    });
  } catch (error) {
    // XP is a background reward and must never fail the message write.
    if (error?.code !== 'unavailable') console.error('Unable to award room XP.', error);
  }
}

// Silent active-minute wallet reward. The caller decides whether the user is
// currently online and actively present.
export async function grantActiveMinuteReward(uid) {
  if (!uid) return;
  await updateDoc(doc(db, 'users', uid), {
    diamonds: increment(DIAMONDS_PER_MINUTE),
    gold: increment(GOLD_PER_MINUTE),
    progressUpdatedAt: serverTimestamp(),
  });
}
