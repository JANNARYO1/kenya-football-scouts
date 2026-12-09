import {
  collection,
  doc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  arrayUnion,
} from 'firebase/firestore';
import { db } from './firebase';
import type { SquadPlayer } from '../../../shared/types';

export function buildPassportKey(fullName: string, dob: string): string {
  const cleanName = fullName.trim().toLowerCase().replace(/\s+/g, '_');
  return `${cleanName}__${dob.trim()}`;
}

export async function createOrLinkPlayerPassport(params: {
  fullName: string;
  dob: string;
  position: SquadPlayer['position'];
  consentGranted: boolean;
  teamId: string;
  tournamentId: string;
}): Promise<{ passportId: string; linkedExisting: boolean }> {
  const { fullName, dob, position, consentGranted, teamId, tournamentId } = params;
  const normalizedKey = buildPassportKey(fullName, dob);
  const now = new Date().toISOString();

  const passportsRef = collection(db, 'player_passports');
  const existingSnap = await getDocs(
    query(passportsRef, where('normalized_key', '==', normalizedKey))
  );

  if (!existingSnap.empty) {
    const existingDoc = existingSnap.docs[0];
    await updateDoc(doc(db, 'player_passports', existingDoc.id), {
      team_ids: arrayUnion(teamId),
      tournament_ids: arrayUnion(tournamentId),
      consent_granted: existingDoc.data().consent_granted || consentGranted,
      updated_at: now,
    });
    return { passportId: existingDoc.id, linkedExisting: true };
  }

  const passportId = `psp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  await setDoc(doc(db, 'player_passports', passportId), {
    id: passportId,
    full_name: fullName.trim(),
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
