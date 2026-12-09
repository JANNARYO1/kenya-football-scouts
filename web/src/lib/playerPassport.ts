import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  arrayUnion,
} from 'firebase/firestore';
import { db } from './firebase';
import type { PlayerPassport, SquadPlayer } from '../../../shared/types';

export function buildPassportKey(fullName: string, dob: string): string {
  const cleanName = fullName.trim().toLowerCase().replace(/\s+/g, '_');
  return `${cleanName}__${dob.trim()}`;
}

export async function fetchAllPassports(): Promise<PlayerPassport[]> {
  const snap = await getDocs(collection(db, 'player_passports'));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as PlayerPassport));
}

export function filterPassportsByQuery(
  passports: PlayerPassport[],
  rawQuery: string
): PlayerPassport[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];
  return passports.filter((p) => {
    const inName = p.full_name.toLowerCase().includes(q);
    const inId = p.id.toLowerCase().includes(q);
    const inNicknames = (p.nicknames || []).some((n) =>
      n.toLowerCase().includes(q)
    );
    return inName || inId || inNicknames;
  });
}

export async function createOrLinkPlayerPassport(params: {
  fullName: string;
  nickname?: string;
  dob: string;
  position: SquadPlayer['position'];
  consentGranted: boolean;
  teamId: string;
  tournamentId: string;
  existingPassportId?: string;
}): Promise<{ passportId: string; linkedExisting: boolean }> {
  const {
    fullName,
    nickname,
    dob,
    position,
    consentGranted,
    teamId,
    tournamentId,
    existingPassportId,
  } = params;
  const cleanNickname = nickname?.trim() || '';
  const normalizedKey = buildPassportKey(fullName, dob);
  const now = new Date().toISOString();

  if (existingPassportId) {
    const directRef = doc(db, 'player_passports', existingPassportId);
    const directSnap = await getDoc(directRef);
    if (directSnap.exists()) {
      await updateDoc(directRef, {
        team_ids: arrayUnion(teamId),
        tournament_ids: arrayUnion(tournamentId),
        ...(cleanNickname ? { nicknames: arrayUnion(cleanNickname) } : {}),
        consent_granted: directSnap.data().consent_granted || consentGranted,
        updated_at: now,
      });
      return { passportId: directSnap.id, linkedExisting: true };
    }
  }

  const passportsRef = collection(db, 'player_passports');
  const existingSnap = await getDocs(
    query(passportsRef, where('normalized_key', '==', normalizedKey))
  );

  if (!existingSnap.empty) {
    const existingDoc = existingSnap.docs[0];
    await updateDoc(doc(db, 'player_passports', existingDoc.id), {
      team_ids: arrayUnion(teamId),
      tournament_ids: arrayUnion(tournamentId),
      ...(cleanNickname ? { nicknames: arrayUnion(cleanNickname) } : {}),
      consent_granted: existingDoc.data().consent_granted || consentGranted,
      updated_at: now,
    });
    return { passportId: existingDoc.id, linkedExisting: true };
  }

  const passportId = `psp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  await setDoc(doc(db, 'player_passports', passportId), {
    id: passportId,
    full_name: fullName.trim(),
    nicknames: cleanNickname ? [cleanNickname] : [],
    normalized_key: normalizedKey,
    dob: dob.trim(),
    primary_position: position,
    consent_granted: consentGranted,
    team_ids: [teamId],
    tournament_ids: [tournamentId],
    created_at: now,
    updated_at: now,
  });

  return { passportId, linkedExisting: false };
}
