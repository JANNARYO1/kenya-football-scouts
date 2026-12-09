import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
  Firestore,
} from 'firebase/firestore';
import { getMessaging, getToken, isSupported } from 'firebase/messaging';
import type { FirebaseApp } from 'firebase/app';

export interface TournamentSubscription {
  userId: string;
  tournamentId: string;
  enabled: boolean;
  fcmToken?: string | null;
  updatedAt?: unknown;
}

export function getSubscriptionDocId(userId: string, tournamentId: string) {
  return `${userId}__${tournamentId}`;
}

export async function getTournamentSubscription(
  db: Firestore,
  userId: string,
  tournamentId: string
): Promise<boolean> {
  if (!userId || !tournamentId) return false;
  const ref = doc(db, 'tournament_subscriptions', getSubscriptionDocId(userId, tournamentId));
  const snap = await getDoc(ref);
  return snap.exists() ? Boolean(snap.data()?.enabled) : false;
}

async function requestPushToken(app?: FirebaseApp): Promise<string | null> {
  if (typeof window === 'undefined' || !('Notification' in window)) return null;

  const permission =
    Notification.permission === 'granted'
      ? 'granted'
      : await Notification.requestPermission();

  if (permission !== 'granted') return null;

  try {
    const supported = await isSupported();
    if (!supported || !app) return null;
    const messaging = getMessaging(app);
    const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
    if (!vapidKey) return null;
    return await getToken(messaging, { vapidKey });
  } catch {
    return null;
  }
}

export async function setTournamentNotifications(params: {
  db: Firestore;
  app?: FirebaseApp;
  userId: string;
  tournamentId: string;
  enabled: boolean;
}): Promise<{ enabled: boolean; permissionDenied?: boolean }> {
  const { db, app, userId, tournamentId, enabled } = params;
  const ref = doc(db, 'tournament_subscriptions', getSubscriptionDocId(userId, tournamentId));

  let fcmToken: string | null = null;
  if (enabled && typeof window !== 'undefined' && 'Notification' in window) {
    if (Notification.permission === 'denied') {
      return { enabled: false, permissionDenied: true };
    }
    fcmToken = await requestPushToken(app);
  }

  const payload: TournamentSubscription = {
    userId,
    tournamentId,
    enabled,
    ...(fcmToken ? { fcmToken } : {}),
    updatedAt: serverTimestamp(),
  };

  await setDoc(ref, payload, { merge: true });
  return { enabled, permissionDenied: false };
}
