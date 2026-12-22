import {
  onDocumentCreated,
  onDocumentDeleted,
} from 'firebase-functions/v2/firestore';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';

initializeApp();

const db = getFirestore();
const messaging = getMessaging();

export const notifyTournamentSubscribers = onDocumentCreated(
  'tournament_updates/{updateId}',
  async (event) => {
    const snap = event.data;
    if (!snap) return;

    const update = snap.data() || {};
    const tournamentId: string | undefined = update.tournamentId;
    if (!tournamentId) return;

    const title: string = update.title || 'KFS Tournament Update';
    const body: string =
      update.message || update.body || 'New tournament update posted.';

    const subsSnap = await db
      .collection('tournament_subscriptions')
      .where('tournamentId', '==', tournamentId)
      .where('enabled', '==', true)
      .get();

    if (subsSnap.empty) return;

    const tokenToDocs = new Map<string, string[]>();
    subsSnap.forEach((docSnap) => {
      const data = docSnap.data() || {};
      const singleToken = typeof data.fcmToken === 'string' ? data.fcmToken : null;
      const multiTokens = Array.isArray(data.fcmTokens) ? data.fcmTokens : [];
      const tokens = singleToken ? [singleToken, ...multiTokens] : multiTokens;

      for (const tok of tokens) {
        if (typeof tok === 'string' && tok.trim().length > 0) {
          const list = tokenToDocs.get(tok) || [];
          list.push(docSnap.id);
          tokenToDocs.set(tok, list);
        }
      }
    });

    const tokens = Array.from(tokenToDocs.keys());
    if (tokens.length === 0) return;

    const chunkSize = 500;
    for (let i = 0; i < tokens.length; i += chunkSize) {
      const batchTokens = tokens.slice(i, i + chunkSize);
      const response = await messaging.sendEachForMulticast({
        tokens: batchTokens,
        notification: { title, body },
        data: {
          tournamentId,
          updateId: event.params.updateId,
        },
        webpush: {
          notification: {
            title,
            body,
          },
        },
      });

      const staleDocIds = new Set<string>();
      response.responses.forEach((res, idx) => {
        if (!res.success && res.error) {
          const code = res.error.code;
          if (
            code === 'messaging/invalid-registration-token' ||
            code === 'messaging/registration-token-not-registered'
          ) {
            const badToken = batchTokens[idx];
            (tokenToDocs.get(badToken) || []).forEach((id) => staleDocIds.add(id));
          }
        }
      });

      for (const docId of staleDocIds) {
        await db.collection('tournament_subscriptions').doc(docId).set(
          { fcmToken: null },
          { merge: true }
        );
      }
    }
  }
);


export const removePlayerFromTeamRoster = onDocumentDeleted(
  'teams/{teamId}/members/{playerUid}',
  async (event) => {
    const teamId = event.params.teamId;
    const playerUid = event.params.playerUid;

    if (!teamId || !playerUid) return;

    const teamRef = db.collection('teams').doc(teamId);
    const teamSnap = await teamRef.get();

    if (!teamSnap.exists) return;

    const teamData = teamSnap.data() || {};
    const roster = Array.isArray(teamData.roster)
      ? teamData.roster
      : [];

    const updatedRoster = roster.filter(
      (player: any) =>
        player.player_id !== playerUid &&
        player.passport_id !== playerUid
    );

    if (updatedRoster.length === roster.length) return;

    await teamRef.update({
      roster: updatedRoster,
    });
  }
);
