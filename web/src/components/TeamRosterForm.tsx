import React, { useState } from 'react';
import { Lock, Check, Plus, ShieldCheck, UserPlus, Trash2 } from 'lucide-react';
import { doc, updateDoc, arrayUnion, arrayRemove } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { createOrLinkPlayerPassport } from '../lib/playerPassport';
import type { Tournament, TournamentTeam, SquadPlayer, ClubOfficial } from '../../../shared/types';

interface Props {
  tournament: Tournament;
  team: TournamentTeam;
}

export const TeamRosterForm: React.FC<Props> = ({ tournament, team }) => {
  const currentUid = auth.currentUser?.uid || '';
  const isKickoffLocked =
    tournament.status !== 'Registration_Open' || new Date() >= new Date(tournament.start_datetime);
  const isTournamentOfficial = tournament.official_ids.includes(currentUid);
  const isAuthorizedOfficial = team.authorized_official_ids.includes(currentUid);
  const canEdit = !isKickoffLocked && isAuthorizedOfficial;

  const [extraOfficialUid, setExtraOfficialUid] = useState('');
  const [accessMsg, setAccessMsg] = useState('');
  const [playerName, setPlayerName] = useState('');
  const [dob, setDob] = useState('');
  const [position, setPosition] = useState<SquadPlayer['position']>('MID');
  const [jersey, setJersey] = useState<number>(10);
  const [isCaptain, setIsCaptain] = useState(false);
  const [consentGranted, setConsentGranted] = useState(false);
  const [staffName, setStaffName] = useState('');
  const [staffRole, setStaffRole] = useState<ClubOfficial['role']>('Head Coach');
  const [staffPhone, setStaffPhone] = useState('');
  const [feedback, setFeedback] = useState('');

  const handleGrantTeamAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = extraOfficialUid.trim();
    if (!isTournamentOfficial || !trimmed) return;
    if (team.authorized_official_ids.includes(trimmed)) {
      setAccessMsg('This UID is already authorized for this team.');
      return;
    }
    try {
      await updateDoc(doc(db, 'tournament_teams', team.id), {
        authorized_official_ids: arrayUnion(trimmed),
      });
      setExtraOfficialUid('');
      setAccessMsg(`Added ${trimmed} as an authorized official for ${team.team_name}.`);
    } catch (err: any) {
      setAccessMsg(`Error: ${err.message}`);
    }
  };

  const handleRevokeTeamAccess = async (uid: string) => {
    if (!isTournamentOfficial || team.authorized_official_ids.length <= 1) return;
    try {
      await updateDoc(doc(db, 'tournament_teams', team.id), {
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
    try {
      const { passportId, linkedExisting } = await createOrLinkPlayerPassport({
        fullName: trimmedName,
        dob,
        position,
        consentGranted: true,
        teamId: team.id,
        tournamentId: tournament.id,
      });

      const newPlayer: SquadPlayer = {
        player_id: `plr_${Date.now()}`,
        passport_id: passportId,
        full_name: trimmedName,
        dob,
        position,
        jersey_number: Number(jersey),
        is_captain: isCaptain,
        consent_granted: true,
      };

      await updateDoc(doc(db, 'tournament_teams', team.id), {
        roster: arrayUnion(newPlayer),
      });

      setPlayerName('');
      setDob('');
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
      role: staffRole,
      phone_number: staffPhone.trim(),
    };
    try {
      await updateDoc(doc(db, 'tournament_teams', team.id), { staff: arrayUnion(newStaff) });
      setStaffName('');
      setStaffPhone('');
      setFeedback(`Added ${newStaff.full_name} (${newStaff.role}).`);
    } catch (err: any) {
      setFeedback(`Error: ${err.message}`);
    }
  };

  return (
    <div className="max-w-md mx-auto space-y-4">
      <div className="flex items-start justify-between px-1">
        <div>
          <h2 className="text-xl font-bold text-gray-900">{team.team_name}</h2>
          <p className="text-xs text-gray-500 mt-0.5">{tournament.name}</p>
        </div>
        {isKickoffLocked ? (
          <span className="inline-flex items-center gap-1 text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-1 rounded-full">
            <Lock className="w-3 h-3" /> Locked
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0F9D58]">
            <Check className="w-3.5 h-3.5" /> Registration open
          </span>
        )}
      </div>

      {isTournamentOfficial && (
        <div className="bg-white rounded-2xl border border-emerald-200 p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-900">
              <ShieldCheck className="w-4 h-4 text-[#0F9D58]" /> Authorized team officials
            </h3>
            <span className="text-[11px] font-medium text-gray-500">Organizer control</span>
          </div>

          <form onSubmit={handleGrantTeamAccess} className="flex gap-2">
            <input
              type="text"
              required
              placeholder="Paste extra official UID"
              value={extraOfficialUid}
              onChange={(e) => setExtraOfficialUid(e.target.value)}
              className="flex-1 border border-gray-300 focus:border-[#0F9D58] focus:outline-none rounded-xl px-3 py-2 text-xs text-gray-900"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 bg-gray-900 hover:bg-gray-800 text-white px-3.5 py-2 rounded-xl text-xs font-semibold"
            >
              <UserPlus className="w-3.5 h-3.5" /> Authorize
            </button>
          </form>

          <ul className="space-y-1.5">
            {team.authorized_official_ids.map((uid) => (
              <li
                key={uid}
                className="flex items-center justify-between text-xs bg-gray-50 px-3 py-2 rounded-xl border border-gray-200/80"
              >
                <span className="font-mono text-gray-700 truncate">{uid}</span>
                {team.authorized_official_ids.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRevokeTeamAccess(uid)}
                    className="text-red-600 hover:text-red-700 ml-2"
                    aria-label="Remove official UID"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>

          {accessMsg && <p className="text-xs font-medium text-[#0F9D58]">{accessMsg}</p>}
        </div>
      )}

      {!isAuthorizedOfficial && (
        <div className="bg-white border border-gray-200 rounded-2xl p-3.5 text-xs text-gray-600">
          Sign in as an authorized official for <strong>{team.team_name}</strong> to add players or coaching staff.
        </div>
      )}

      <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-3">
        <h3 className="text-sm font-semibold text-gray-900">Squad list ({team.roster.length})</h3>
        <div className="divide-y divide-gray-100">
          {team.roster.map((p) => (
            <div key={p.player_id} className="flex items-center justify-between py-2.5 text-sm">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-gray-100 text-gray-800 text-xs font-semibold flex items-center justify-center">
                  {p.jersey_number}
                </span>
                <div>
                  <p className="font-medium text-gray-900">
                    {p.full_name} {p.is_captain && <span className="text-xs text-[#0F9D58] font-semibold">(C)</span>}
                  </p>
                  <p className="text-xs text-gray-500">
                    {p.dob}{p.passport_id ? ` • ${p.passport_id}` : ''}
                  </p>
                </div>
              </div>
              <span className="text-xs font-medium text-gray-600 bg-gray-100 px-2 py-0.5 rounded-md">
                {p.position}
              </span>
            </div>
          ))}
        </div>
      </div>

      {canEdit && (
        <>
          <form onSubmit={handleAddPlayer} className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-3.5">
            <h3 className="text-sm font-semibold text-gray-900">Add player</h3>
            <input type="text" required placeholder="Full name (e.g. Juma Omar)" value={playerName} onChange={(e) => setPlayerName(e.target.value)} className="w-full border border-gray-300 rounded-xl px-3.5 py-2 text-sm text-gray-900" />
            <div className="grid grid-cols-2 gap-2.5">
              <input type="date" required value={dob} onChange={(e) => setDob(e.target.value)} className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm text-gray-900" />
              <select value={position} onChange={(e) => setPosition(e.target.value as SquadPlayer['position'])} className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm text-gray-900 bg-white">
                <option value="GK">Goalkeeper (GK)</option>
                <option value="DEF">Defender (DEF)</option>
                <option value="MID">Midfielder (MID)</option>
                <option value="FWD">Forward (FWD)</option>
              </select>
            </div>
            <div className="flex items-center justify-between gap-3">
              <input type="number" min={1} max={99} required value={jersey} onChange={(e) => setJersey(Number(e.target.value))} className="w-24 border border-gray-300 rounded-xl px-3.5 py-2 text-sm text-gray-900" />
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={isCaptain} onChange={(e) => setIsCaptain(e.target.checked)} className="accent-[#0F9D58]" />
                Team captain
              </label>
            </div>
            <label className="flex items-start gap-2 text-xs text-gray-600 leading-relaxed">
              <input type="checkbox" required checked={consentGranted} onChange={(e) => setConsentGranted(e.target.checked)} className="mt-0.5 accent-[#0F9D58]" />
              <span>Player consents to basic scouting profile collection under the Kenya Data Protection Act.</span>
            </label>
            <button type="submit" className="w-full inline-flex items-center justify-center gap-1.5 bg-[#0F9D58] hover:bg-[#0D8A4D] text-white font-semibold py-3 rounded-xl text-sm">
              <Plus className="w-4 h-4" /> Add player to squad
            </button>
          </form>

          <form onSubmit={handleAddStaff} className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-3">
            <h3 className="text-sm font-semibold text-gray-900">Add team official</h3>
            <input type="text" required placeholder="Official full name" value={staffName} onChange={(e) => setStaffName(e.target.value)} className="w-full border border-gray-300 rounded-xl px-3.5 py-2 text-sm text-gray-900" />
            <div className="grid grid-cols-2 gap-2.5">
              <select value={staffRole} onChange={(e) => setStaffRole(e.target.value as ClubOfficial['role'])} className="border border-gray-300 rounded-xl px-3 py-2 text-sm text-gray-900 bg-white">
                <option value="Head Coach">Head Coach</option>
                <option value="Assistant Coach">Assistant Coach</option>
                <option value="Team Manager">Team Manager</option>
                <option value="Medic">Medic</option>
              </select>
              <input type="tel" required placeholder="07XX XXX XXX" value={staffPhone} onChange={(e) => setStaffPhone(e.target.value)} className="border border-gray-300 rounded-xl px-3.5 py-2 text-sm text-gray-900" />
            </div>
            <button type="submit" className="w-full bg-gray-900 hover:bg-gray-800 text-white font-semibold py-2.5 rounded-xl text-sm">
              Save official
            </button>
          </form>
        </>
      )}

      {feedback && (
        <p className="text-xs font-medium text-[#0F9D58] bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 rounded-xl">
          {feedback}
        </p>
      )}
    </div>
  );
};
