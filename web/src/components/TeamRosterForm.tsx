import React, { useState } from 'react';
import { Lock, UserCheck, PlusCircle, ShieldAlert, Search } from 'lucide-react';
import { doc, getDoc, updateDoc, arrayUnion } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import type { Tournament, TournamentTeam, SquadPlayer, ClubOfficial, PlayerProfile } from '../../../shared/types';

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

  const [passportIdInput, setPassportIdInput] = useState('');
  const [linkedPlayerId, setLinkedPlayerId] = useState('');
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

  const handleLookupPassport = async () => {
    const trimmedId = passportIdInput.trim();
    if (!trimmedId) return;
    try {
      const snap = await getDoc(doc(db, 'players', trimmedId));
      if (!snap.exists()) {
        setFeedback('No Player Passport found with that ID.');
        return;
      }
      const p = snap.data() as PlayerProfile;
      setLinkedPlayerId(p.id);
      setPlayerName(p.full_name);
      setDob(p.dob);
      setPosition(p.primary_position);
      setConsentGranted(p.consent_granted);
      setFeedback(`Linked KFS Passport: ${p.full_name} (${p.primary_position})`);
    } catch (err: any) {
      setFeedback(`Lookup failed: ${err.message}`);
    }
  };

  const handleAddPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !consentGranted) return;

    const newPlayer: SquadPlayer = {
      player_id: linkedPlayerId || `plr_${Date.now()}`,
      full_name: playerName.trim(),
      dob,
      position,
      jersey_number: Number(jersey),
      is_captain: isCaptain,
      consent_granted: true,
    };

    try {
      await updateDoc(doc(db, 'tournament_teams', team.id), { roster: arrayUnion(newPlayer) });
      setPassportIdInput('');
      setLinkedPlayerId('');
      setPlayerName('');
      setDob('');
      setIsCaptain(false);
      setConsentGranted(false);
      setFeedback(`Added ${newPlayer.full_name} (#${newPlayer.jersey_number}) to squad.`);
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
      <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-gray-900">{team.team_name}</h2>
          <p className="text-xs text-gray-500">
            {team.is_registered_club ? 'Registered club' : 'Grassroots squad'} • {tournament.name}
          </p>
        </div>
        {isKickoffLocked ? (
          <span className="inline-flex items-center gap-1 text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 px-2.5 py-1 rounded-full">
            <Lock className="w-3.5 h-3.5" /> Locked
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs font-semibold bg-emerald-50 text-[#0F9D58] border border-emerald-200 px-2.5 py-1 rounded-full">
            <UserCheck className="w-3.5 h-3.5" /> Open
          </span>
        )}
      </div>

      {!isAuthorizedOfficial && (
        <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>Only authorized officials for {team.team_name} can edit this squad.</span>
        </div>
      )}

      {canEdit && (
        <>
          <form onSubmit={handleAddPlayer} className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-gray-900">Add player to squad</h3>

            {/* Optional Player Passport Link */}
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Link KFS Player ID <span className="text-gray-400 font-normal">(carries over career stats)</span>
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Paste player's KFS ID"
                  value={passportIdInput}
                  onChange={(e) => setPassportIdInput(e.target.value)}
                  className="flex-1 border border-gray-300 rounded-xl px-3 py-2 text-xs font-mono text-gray-900"
                />
                <button
                  type="button"
                  onClick={handleLookupPassport}
                  className="inline-flex items-center gap-1 bg-gray-100 hover:bg-gray-200 text-gray-800 px-3 py-2 rounded-xl text-xs font-semibold"
                >
                  <Search className="w-3.5 h-3.5" /> Link
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                required
                placeholder="Player full name"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                className="border border-gray-300 rounded-xl px-3 py-2 text-sm text-gray-900"
              />
              <input
                type="date"
                required
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="border border-gray-300 rounded-xl px-3 py-2 text-sm text-gray-900"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <select
                value={position}
                onChange={(e) => setPosition(e.target.value as SquadPlayer['position'])}
                className="border border-gray-300 rounded-xl px-2.5 py-2 text-sm bg-white text-gray-900"
              >
                <option value="GK">GK</option>
                <option value="DEF">DEF</option>
                <option value="MID">MID</option>
                <option value="FWD">FWD</option>
              </select>
              <input
                type="number"
                min={1}
                max={99}
                required
                placeholder="Jersey #"
                value={jersey}
                onChange={(e) => setJersey(Number(e.target.value))}
                className="border border-gray-300 rounded-xl px-3 py-2 text-sm text-gray-900"
              />
              <label className="flex items-center justify-center gap-1.5 text-xs font-medium text-gray-700 border border-gray-300 rounded-xl px-2">
                <input
                  type="checkbox"
                  checked={isCaptain}
                  onChange={(e) => setIsCaptain(e.target.checked)}
                  className="accent-[#0F9D58]"
                />
                Captain
              </label>
            </div>

            <label className="flex items-start gap-2 text-xs text-gray-600 leading-relaxed">
              <input
                type="checkbox"
                required
                checked={consentGranted}
                onChange={(e) => setConsentGranted(e.target.checked)}
                className="mt-0.5 accent-[#0F9D58]"
              />
              <span>
                Player consents to basic scouting profile collection under the Kenya Data Protection Act.
              </span>
            </label>

            <button
              type="submit"
              className="w-full flex items-center justify-center gap-1.5 bg-[#0F9D58] hover:bg-[#0D8A4D] text-white py-2.5 rounded-xl text-sm font-semibold"
            >
              <PlusCircle className="w-4 h-4" /> Add player
            </button>
          </form>

          <form onSubmit={handleAddStaff} className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-gray-900">Add technical staff</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                required
                placeholder="Official name"
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                className="border border-gray-300 rounded-xl px-3 py-2 text-sm text-gray-900"
              />
              <select
                value={staffRole}
                onChange={(e) => setStaffRole(e.target.value as ClubOfficial['role'])}
                className="border border-gray-300 rounded-xl px-2.5 py-2 text-sm bg-white text-gray-900"
              >
                <option value="Head Coach">Head Coach</option>
                <option value="Assistant Coach">Assistant Coach</option>
                <option value="Team Manager">Team Manager</option>
                <option value="Medic">Medic</option>
              </select>
              <input
                type="tel"
                required
                placeholder="07XX..."
                value={staffPhone}
                onChange={(e) => setStaffPhone(e.target.value)}
                className="border border-gray-300 rounded-xl px-3 py-2 text-sm text-gray-900"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-gray-900 text-white py-2.5 rounded-xl text-sm font-semibold"
            >
              Add official
            </button>
          </form>
        </>
      )}

      {feedback && (
        <p className="text-xs font-medium text-[#0F9D58] bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">
          {feedback}
        </p>
      )}

      <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-2">
        <h3 className="text-sm font-bold text-gray-900">Registered squad ({team.roster.length})</h3>
        {team.roster.length === 0 ? (
          <p className="text-xs text-gray-500">No players registered yet.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {team.roster.map((p) => (
              <li key={p.player_id} className="flex items-center justify-between py-2.5 text-xs">
                <span>
                  <strong className="mr-1.5 text-gray-900">#{p.jersey_number}</strong>
                  {p.full_name} {p.is_captain && <span className="text-[#0F9D58] font-bold">(C)</span>}
                </span>
                <span className="font-mono text-gray-500">{p.position}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
