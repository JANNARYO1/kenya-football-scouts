import React, { useEffect, useMemo, useState } from 'react';
import { Lock, Check, Plus, ShieldCheck, UserPlus, Trash2, Sparkles, X, Camera } from 'lucide-react';
import { doc, updateDoc, arrayUnion, arrayRemove, collection, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { createOrLinkPlayerPassport, filterPassportsByQuery } from '../lib/playerPassport';
import { readCroppedImageDataUrl } from '../lib/imageUpload';
import type {
  Tournament,
  TournamentTeam,
  SquadPlayer,
  ClubOfficial,
  PlayerPassport,
} from '../../../shared/types';

interface Props {
  tournament: Tournament;
  team: TournamentTeam;
}

export const TeamRosterForm: React.FC<Props> = ({ tournament, team }) => {
  const currentUid = auth.currentUser?.uid || '';
  const isKickoffLocked =
    tournament.status !== 'Registration_Open' || new Date() >= new Date(tournament.start_datetime);
  const isAuthorizedOfficial = team.authorized_official_ids.includes(currentUid);
  const canEdit = !isKickoffLocked && isAuthorizedOfficial;

  const [knownPassports, setKnownPassports] = useState<PlayerPassport[]>([]);
  const [linkedPassportId, setLinkedPassportId] = useState<string>('');

  const [extraOfficialUid, setExtraOfficialUid] = useState('');
  const [accessMsg, setAccessMsg] = useState('');
  const [playerName, setPlayerName] = useState('');
  const [nickname, setNickname] = useState('');
  const [playerPhotoUrl, setPlayerPhotoUrl] = useState('');
  const [dob, setDob] = useState('');
  const [position, setPosition] = useState<SquadPlayer['position']>('MID');
  const [jersey, setJersey] = useState<number>(10);
  const [isCaptain, setIsCaptain] = useState(false);
  const [consentGranted, setConsentGranted] = useState(false);

  const [staffName, setStaffName] = useState('');
  const [staffPhotoUrl, setStaffPhotoUrl] = useState('');
  const [staffRole, setStaffRole] = useState<ClubOfficial['role']>('Head Coach');
  const [staffPhone, setStaffPhone] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'player_passports'),
      (snap) => {
        setKnownPassports(snap.docs.map((d) => ({ id: d.id, ...d.data() } as PlayerPassport)));
      },
      () => {}
    );
    return () => unsub();
  }, []);

  const nameSuggestions = useMemo(() => {
    if (linkedPassportId) return [];
    const queryText = playerName.trim() || nickname.trim();
    if (queryText.length < 2) return [];
    return filterPassportsByQuery(knownPassports, queryText).slice(0, 5);
  }, [knownPassports, playerName, nickname, linkedPassportId]);

  const handleSelectSuggestion = (passport: PlayerPassport) => {
    setLinkedPassportId(passport.id);
    setPlayerName(passport.full_name);
    if (!nickname.trim() && passport.nicknames && passport.nicknames.length > 0) {
      setNickname(passport.nicknames[0]);
    }
    if (!playerPhotoUrl && passport.photo_url) {
      setPlayerPhotoUrl(passport.photo_url);
    }
    setDob(passport.dob);
    setPosition(passport.primary_position);
    setConsentGranted(Boolean(passport.consent_granted));
  };

  const handleClearLinkedPassport = () => {
    setLinkedPassportId('');
  };

  const handlePlayerPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await readCroppedImageDataUrl(file);
      setPlayerPhotoUrl(url);
    } catch (err: any) {
      setFeedback(err.message);
    }
  };

  const handleStaffPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await readCroppedImageDataUrl(file);
      setStaffPhotoUrl(url);
    } catch (err: any) {
      setFeedback(err.message);
    }
  };

  const handleGrantTeamAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = extraOfficialUid.trim();
    if (!isAuthorizedOfficial || !trimmed) return;
    if (team.authorized_official_ids.length >= 4) {
      setAccessMsg('This team already has its lead official and 3 additional officials.');
      return;
    }
    if (team.authorized_official_ids.includes(trimmed)) {
      setAccessMsg('This UID is already authorized for this team.');
      return;
    }
    try {
      await updateDoc(doc(db, 'tournaments', tournament.id, 'teams', team.id), {
        authorized_official_ids: arrayUnion(trimmed),
      });
      setExtraOfficialUid('');
      setAccessMsg(`Added ${trimmed} as an authorized official for ${team.team_name}.`);
    } catch (err: any) {
      setAccessMsg(`Error: ${err.message}`);
    }
  };

  const handleRevokeTeamAccess = async (uid: string) => {
    if (!isAuthorizedOfficial || team.authorized_official_ids.length <= 1 || uid === team.authorized_official_ids[0]) return;
    try {
      await updateDoc(doc(db, 'tournaments', tournament.id, 'teams', team.id), {
        authorized_official_ids: arrayRemove(uid),
      });
      setAccessMsg(`Removed ${uid} from ${team.team_name}.`);
    } catch (err: any) {
      setAccessMsg(`Error: ${err.message}`);
    }
  };

  const handleAddPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !consentGranted) return;

    const trimmedName = playerName.trim();
    const trimmedNickname = nickname.trim();
    try {
      const { passportId, linkedExisting, photoUrl } = await createOrLinkPlayerPassport({
        fullName: trimmedName,
        nickname: trimmedNickname || undefined,
        photoUrl: playerPhotoUrl || undefined,
        dob,
        position,
        consentGranted: true,
        teamId: team.id,
        tournamentId: tournament.id,
        existingPassportId: linkedPassportId || undefined,
      });

      const newPlayer: SquadPlayer = {
        player_id: `plr_${Date.now()}`,
        passport_id: passportId,
        ...(photoUrl ? { photo_url: photoUrl } : {}),
        full_name: trimmedName,
        ...(trimmedNickname ? { nickname: trimmedNickname } : {}),
        dob,
        position,
        jersey_number: Number(jersey),
        is_captain: isCaptain,
        consent_granted: true,
      };

      await updateDoc(doc(db, 'tournaments', tournament.id, 'teams', team.id), {
        roster: arrayUnion(newPlayer),
      });

      setPlayerName('');
      setNickname('');
      setPlayerPhotoUrl('');
      setDob('');
      setLinkedPassportId('');
      setIsCaptain(false);
      setConsentGranted(false);
      setFeedback(
        linkedExisting
          ? `Added ${newPlayer.full_name} (#${newPlayer.jersey_number}) and linked existing passport (${passportId}).`
          : `Added ${newPlayer.full_name} (#${newPlayer.jersey_number}) and created passport (${passportId}).`
      );
    } catch (err: any) {
      setFeedback(`Error: ${err.message}`);
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    const newStaff: ClubOfficial = {
      full_name: staffName.trim(),
      ...(staffPhotoUrl ? { photo_url: staffPhotoUrl } : {}),
      role: staffRole,
      phone_number: staffPhone.trim(),
    };
    try {
      await updateDoc(doc(db, 'tournaments', tournament.id, 'teams', team.id), { staff: arrayUnion(newStaff) });
      setStaffName('');
      setStaffPhotoUrl('');
      setStaffPhone('');
      setFeedback(`Added ${newStaff.full_name} (${newStaff.role}).`);
    } catch (err: any) {
      setFeedback(`Error: ${err.message}`);
    }
  };

  return (
    <div className="max-w-md mx-auto space-y-4">
      <div className="flex items-start justify-between px-1">
        <div className="flex items-center gap-3 min-w-0">
          {team.badge_url ? (
            <img
              src={team.badge_url}
              alt={team.team_name}
              className="w-11 h-11 rounded-xl object-cover border border-white/25 shrink-0"
            />
          ) : (
            <div className="w-11 h-11 rounded-xl bg-emerald-500 text-black font-bold text-sm flex items-center justify-center shrink-0">
              {team.team_name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-white truncate">{team.team_name}</h2>
            <p className="text-xs text-white/65 mt-0.5 truncate">{tournament.name}</p>
          </div>
        </div>
        {isKickoffLocked ? (
          <span className="inline-flex items-center gap-1 text-xs font-semibold bg-black text-white border border-white/30 px-2.5 py-1 rounded-full shrink-0">
            <Lock className="w-3 h-3 text-emerald-400" /> Locked
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 shrink-0">
            <Check className="w-3.5 h-3.5" /> Registration open
          </span>
        )}
      </div>

      {isAuthorizedOfficial && (
        <div className="bg-white rounded-2xl border border-black p-4 space-y-3 text-black">
          <div className="flex items-center justify-between">
            <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-black">
              <ShieldCheck className="w-4 h-4 text-emerald-600" /> Team officials ({team.authorized_official_ids.length}/4)
            </h3>
            <span className="text-[11px] font-medium text-black/65">Team official control</span>
          </div>

          <form onSubmit={handleGrantTeamAccess} className="flex gap-2">
            <input
              type="text"
              required
              placeholder="Add another team official UID"
              value={extraOfficialUid}
              onChange={(e) => setExtraOfficialUid(e.target.value)}
              className="flex-1 border border-black focus:border-emerald-600 focus:outline-none rounded-xl px-3 py-2 text-xs text-black"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 bg-black hover:bg-black/85 text-white px-3.5 py-2 rounded-xl text-xs font-semibold"
            >
              <UserPlus className="w-3.5 h-3.5 text-emerald-400" /> Authorize
            </button>
          </form>

          <ul className="space-y-1.5">
            {team.authorized_official_ids.map((uid) => (
              <li
                key={uid}
                className="flex items-center justify-between text-xs bg-black/5 px-3 py-2 rounded-xl border border-black/20"
              >
                <span className="font-mono text-black truncate">{uid}</span>
                {team.authorized_official_ids.length > 1 && uid !== team.authorized_official_ids[0] && (
                  <button
                    type="button"
                    onClick={() => handleRevokeTeamAccess(uid)}
                    className="text-black hover:text-emerald-700 ml-2"
                    aria-label="Remove official UID"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>

          {accessMsg && <p className="text-xs font-semibold text-emerald-700">{accessMsg}</p>}
        </div>
      )}

      {!isAuthorizedOfficial && (
        <div className="bg-white border border-black rounded-2xl p-3.5 text-xs text-black">
          Sign in as an authorized official for <strong>{team.team_name}</strong> to add players or coaching staff.
        </div>
      )}

      <div className="bg-white rounded-2xl border border-black p-4 space-y-3 text-black">
        <h3 className="text-sm font-semibold text-black">Squad list ({team.roster.length})</h3>
        <div className="divide-y divide-black/15">
          {team.roster.map((p) => (
            <div key={p.player_id} className="flex items-center justify-between py-2.5 text-sm">
              <div className="flex items-center gap-2.5 min-w-0">
                {p.photo_url ? (
                  <img
                    src={p.photo_url}
                    alt={p.full_name}
                    className="w-8 h-8 rounded-full object-cover border border-black shrink-0"
                  />
                ) : (
                  <span className="w-8 h-8 rounded-full bg-black text-emerald-400 text-xs font-bold flex items-center justify-center shrink-0">
                    {p.full_name.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="w-7 h-7 rounded-lg bg-black/5 border border-black/20 text-black text-xs font-semibold flex items-center justify-center shrink-0">
                  {p.jersey_number}
                </span>
                <div className="min-w-0">
                  <p className="font-medium text-black truncate">
                    {p.full_name}{' '}
                    {p.nickname && (
                      <span className="text-xs font-normal text-black/65">"{p.nickname}"</span>
                    )}{' '}
                    {p.is_captain && <span className="text-xs text-emerald-700 font-semibold">(C)</span>}
                  </p>
                  <p className="text-xs text-black/65 truncate">
                    {p.dob}{p.passport_id ? ` • ${p.passport_id}` : ''}
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-black bg-emerald-50 border border-emerald-600 px-2 py-0.5 rounded-md shrink-0 ml-2">
                {p.position}
              </span>
            </div>
          ))}
        </div>

        {team.staff && team.staff.length > 0 && (
          <div className="pt-3 border-t border-black/15 space-y-2">
            <h4 className="text-xs font-semibold text-black">Technical bench ({team.staff.length})</h4>
            <div className="divide-y divide-black/10">
              {team.staff.map((st, idx) => (
                <div key={`${st.full_name}_${idx}`} className="flex items-center justify-between py-2 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {st.photo_url ? (
                      <img
                        src={st.photo_url}
                        alt={st.full_name}
                        className="w-7 h-7 rounded-full object-cover border border-black shrink-0"
                      />
                    ) : (
                      <span className="w-7 h-7 rounded-full bg-black text-white font-bold flex items-center justify-center shrink-0">
                        {st.full_name.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold text-black truncate">{st.full_name}</p>
                      <p className="text-black/65 truncate">{st.phone_number}</p>
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-black bg-black/5 border border-black/20 px-2 py-0.5 rounded shrink-0">
                    {st.role}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {canEdit && (
        <>
          <form onSubmit={handleAddPlayer} className="bg-white rounded-2xl border border-black p-4 space-y-3.5 text-black">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-black">Add player</h3>
              {linkedPassportId && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-600 px-2 py-0.5 rounded-full">
                  Linked: {linkedPassportId.slice(0, 12)}...
                  <button
                    type="button"
                    onClick={handleClearLinkedPassport}
                    className="ml-0.5 text-black hover:text-emerald-700"
                    aria-label="Unlink passport"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 bg-black/5 border border-black/20 rounded-xl p-2.5">
              {playerPhotoUrl ? (
                <img
                  src={playerPhotoUrl}
                  alt="Player photo preview"
                  className="w-11 h-11 rounded-full object-cover border border-black shrink-0"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-black text-emerald-400 flex items-center justify-center shrink-0">
                  <Camera className="w-4 h-4" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <label className="block text-xs font-semibold text-black mb-1">
                  Player profile pic
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePlayerPhotoUpload}
                  className="block w-full text-xs text-black file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border file:border-black file:text-xs file:font-semibold file:bg-white file:text-black hover:file:bg-emerald-50"
                />
              </div>
            </div>

            <div className="space-y-2">
              <input
                type="text"
                required
                placeholder="Full name (e.g. Juma Omar)"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                className="w-full border border-black focus:border-emerald-600 focus:outline-none rounded-xl px-3.5 py-2 text-sm text-black"
              />
              <input
                type="text"
                placeholder="Nickname / pitch alias (optional, e.g. Kante)"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                className="w-full border border-black focus:border-emerald-600 focus:outline-none rounded-xl px-3.5 py-2 text-sm text-black"
              />
            </div>

            {nameSuggestions.length > 0 && (
              <div className="bg-emerald-50 border border-emerald-600 rounded-xl p-2.5 space-y-1.5">
                <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800">
                  <Sparkles className="w-3 h-3" /> Existing player in database — tap to link:
                </p>
                <div className="divide-y divide-black/15 bg-white rounded-lg border border-black overflow-hidden">
                  {nameSuggestions.map((match) => (
                    <button
                      key={match.id}
                      type="button"
                      onClick={() => handleSelectSuggestion(match)}
                      className="w-full text-left px-3 py-2 hover:bg-emerald-50 transition flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {match.photo_url ? (
                          <img
                            src={match.photo_url}
                            alt={match.full_name}
                            className="w-7 h-7 rounded-full object-cover border border-black shrink-0"
                          />
                        ) : (
                          <span className="w-7 h-7 rounded-full bg-black text-emerald-400 text-[10px] font-bold flex items-center justify-center shrink-0">
                            {match.full_name.slice(0, 1).toUpperCase()}
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-black truncate">
                            {match.full_name}
                            {match.nicknames && match.nicknames.length > 0 && (
                              <span className="font-normal text-black/65">
                                {' '}({match.nicknames.join(', ')})
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-black/65">
                            DOB: {match.dob} • {match.team_ids.length} team(s)
                          </p>
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold bg-black/5 border border-black/20 text-black px-2 py-0.5 rounded shrink-0">
                        {match.primary_position}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <input type="date" required value={dob} onChange={(e) => setDob(e.target.value)} className="w-full border border-black rounded-xl px-3 py-2 text-sm text-black" />
              <select value={position} onChange={(e) => setPosition(e.target.value as SquadPlayer['position'])} className="w-full border border-black rounded-xl px-3 py-2 text-sm text-black bg-white">
                <option value="GK">Goalkeeper (GK)</option>
                <option value="DEF">Defender (DEF)</option>
                <option value="MID">Midfielder (MID)</option>
                <option value="FWD">Forward (FWD)</option>
              </select>
            </div>
            <div className="flex items-center justify-between gap-3">
              <input type="number" min={1} max={99} required value={jersey} onChange={(e) => setJersey(Number(e.target.value))} className="w-24 border border-black rounded-xl px-3.5 py-2 text-sm text-black" />
              <label className="flex items-center gap-2 text-sm text-black">
                <input type="checkbox" checked={isCaptain} onChange={(e) => setIsCaptain(e.target.checked)} className="accent-emerald-600" />
                Team captain
              </label>
            </div>
            <label className="flex items-start gap-2 text-xs text-black/80 leading-relaxed">
              <input type="checkbox" required checked={consentGranted} onChange={(e) => setConsentGranted(e.target.checked)} className="mt-0.5 accent-emerald-600" />
              <span>Player consents to basic scouting profile collection under the Kenya Data Protection Act.</span>
            </label>
            <button type="submit" className="w-full inline-flex items-center justify-center gap-1.5 bg-emerald-500 hover:bg-emerald-400 text-black font-semibold py-3 rounded-xl text-sm">
              <Plus className="w-4 h-4" /> {linkedPassportId ? 'Link & add player to squad' : 'Add player to squad'}
            </button>
          </form>

          <form onSubmit={handleAddStaff} className="bg-white rounded-2xl border border-black p-4 space-y-3 text-black">
            <h3 className="text-sm font-semibold text-black">Add team official</h3>
            <div className="flex items-center gap-3 bg-black/5 border border-black/20 rounded-xl p-2.5">
              {staffPhotoUrl ? (
                <img
                  src={staffPhotoUrl}
                  alt="Official photo preview"
                  className="w-10 h-10 rounded-full object-cover border border-black shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-black text-emerald-400 flex items-center justify-center shrink-0">
                  <Camera className="w-4 h-4" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <label className="block text-xs font-semibold text-black mb-1">
                  Official profile pic
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleStaffPhotoUpload}
                  className="block w-full text-xs text-black file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border file:border-black file:text-xs file:font-semibold file:bg-white file:text-black hover:file:bg-emerald-50"
                />
              </div>
            </div>
            <input type="text" required placeholder="Official full name" value={staffName} onChange={(e) => setStaffName(e.target.value)} className="w-full border border-black rounded-xl px-3.5 py-2 text-sm text-black" />
            <div className="grid grid-cols-2 gap-2.5">
              <select value={staffRole} onChange={(e) => setStaffRole(e.target.value as ClubOfficial['role'])} className="border border-black rounded-xl px-3 py-2 text-sm text-black bg-white">
                <option value="Head Coach">Head Coach</option>
                <option value="Assistant Coach">Assistant Coach</option>
                <option value="Team Manager">Team Manager</option>
                <option value="Medic">Medic</option>
              </select>
              <input type="tel" required placeholder="07XX XXX XXX" value={staffPhone} onChange={(e) => setStaffPhone(e.target.value)} className="border border-black rounded-xl px-3.5 py-2 text-sm text-black" />
            </div>
            <button type="submit" className="w-full bg-black hover:bg-black/85 text-white font-semibold py-2.5 rounded-xl text-sm">
              Save official
            </button>
          </form>
        </>
      )}

      {feedback && (
        <p className="text-xs font-semibold text-emerald-300 bg-black border border-emerald-500 px-3.5 py-2.5 rounded-xl">
          {feedback}
        </p>
      )}
    </div>
  );
};
