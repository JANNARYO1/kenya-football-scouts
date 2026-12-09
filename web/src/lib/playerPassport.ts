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
  photoUrl?: string;
  dob: string;
  position: SquadPlayer['position'];
  consentGranted: boolean;
  teamId: string;
  tournamentId: string;
  existingPassportId?: string;
}): Promise<{ passportId: string; linkedExisting: boolean; photoUrl?: string }> {
  const {
    fullName,
    nickname,
    photoUrl,
    dob,
    position,
    consentGranted,
    teamId,
    tournamentId,
    existingPassportId,
  } = params;
  const cleanNickname = nickname?.trim() || '';
  const cleanPhoto = photoUrl?.trim() || '';
  const normalizedKey = buildPassportKey(fullName, dob);
  const now = new Date().toISOString();

  if (existingPassportId) {
    const directRef = doc(db, 'player_passports', existingPassportId);
    const directSnap = await getDoc(directRef);
    if (directSnap.exists()) {
      const existingData = directSnap.data();
      const resolvedPhoto = cleanPhoto || existingData.photo_url || '';
      await updateDoc(directRef, {
        team_ids: arrayUnion(teamId),
        tournament_ids: arrayUnion(tournamentId),
        ...(cleanNickname ? { nicknames: arrayUnion(cleanNickname) } : {}),
        ...(resolvedPhoto ? { photo_url: resolvedPhoto } : {}),
        consent_granted: existingData.consent_granted || consentGranted,
        updated_at: now,
      });
      return {
        passportId: directSnap.id,
        linkedExisting: true,
        photoUrl: resolvedPhoto || undefined,
      };
    }
  }

  const passportsRef = collection(db, 'player_passports');
  const existingSnap = await getDocs(
    query(passportsRef, where('normalized_key', '==', normalizedKey))
  );

  if (!existingSnap.empty) {
    const existingDoc = existingSnap.docs[0];
    const existingData = existingDoc.data();
    const resolvedPhoto = cleanPhoto || existingData.photo_url || '';
    await updateDoc(doc(db, 'player_passports', existingDoc.id), {
      team_ids: arrayUnion(teamId),
      tournament_ids: arrayUnion(tournamentId),
      ...(cleanNickname ? { nicknames: arrayUnion(cleanNickname) } : {}),
      ...(resolvedPhoto ? { photo_url: resolvedPhoto } : {}),
      consent_granted: existingData.consent_granted || consentGranted,
      updated_at: now,
    });
    return {
      passportId: existingDoc.id,
      linkedExisting: true,
      photoUrl: resolvedPhoto || undefined,
    };
  }

  const passportId = `psp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  await setDoc(doc(db, 'player_passports', passportId), {
    id: passportId,
    full_name: fullName.trim(),
    nicknames: cleanNickname ? [cleanNickname] : [],
    ...(cleanPhoto ? { photo_url: cleanPhoto } : {}),
    normalized_key: normalizedKey,
    dob: dob.trim(),
    primary_position: position,
    consent_granted: consentGranted,
    team_ids: [teamId],
    tournament_ids: [tournamentId],
    created_at: now,
    updated_at: now,
  });

  return {
    passportId,
    linkedExisting: false,
    photoUrl: cleanPhoto || undefined,
  };
}
