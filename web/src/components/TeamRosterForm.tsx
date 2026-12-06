import React, { useState } from 'react';
import { Lock, UserCheck, PlusCircle, ShieldAlert } from 'lucide-react';
import { doc, updateDoc, arrayUnion } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import type { Tournament, TournamentTeam, SquadPlayer, ClubOfficial } from '../../../shared/types';

interface Props {
  tournament: Tournament;
  team: TournamentTeam;
}

export const TeamRosterForm: React.FC<Props> = ({ tournament, team }) => {
  const currentUid = auth.currentUser?.uid || '';

  // Enforce kickoff lock & team-official authorization
  const isKickoffLocked =
    tournament.status !== 'Registration_Open' ||
    new Date() >= new Date(tournament.start_datetime);
  const isAuthorizedOfficial = team.authorized_official_ids.includes(currentUid);
  const canEdit = !isKickoffLocked && isAuthorizedOfficial;

  // Player form state
  const [playerName, setPlayerName] = useState('');
  const [dob, setDob] = useState('');
  const [position, setPosition] = useState<SquadPlayer['position']>('MID');
  const [jersey, setJersey] = useState<number>(10);
  const [isCaptain, setIsCaptain] = useState(false);
  const [consentGranted, setConsentGranted] = useState(false);

  // Staff form state
  const [staffName, setStaffName] = useState('');
  const [staffRole, setStaffRole] = useState<ClubOfficial['role']>('Head Coach');
  const [staffPhone, setStaffPhone] = useState('');
  const [feedback, setFeedback] = useState('');

  const handleAddPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !consentGranted) return;

    const newPlayer: SquadPlayer = {
      player_id: `plr_${Date.now()}`,
      full_name: playerName.trim(),
      dob,
      position,
      jersey_number: Number(jersey),
      is_captain: isCaptain,
      consent_granted: true,
    };

    try {
      await updateDoc(doc(db, 'tournament_teams', team.id), {
        roster: arrayUnion(newPlayer),
      });
      setPlayerName('');
      setDob('');
      setIsCaptain(false);
      setConsentGranted(false);
      setFeedback(`Added ${newPlayer.full_name} (#${newPlayer.jersey_number}) to squad.`);
    } catch (err: any) {
      setFeedback(`Failed to add player: ${err.message}`);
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
      await updateDoc(doc(db, 'tournament_teams', team.id), {
        staff: arrayUnion(newStaff),
      });
      setStaffName('');
      setStaffPhone('');
      setFeedback(`Added ${newStaff.full_name} (${newStaff.role}).`);
    } catch (err: any) {
      setFeedback(`Failed to add staff: ${err.message}`);
    }
  };

  return (
    <div className="max-w-lg mx-auto p-4 bg-white rounded-xl shadow border space-y-5">
      <div className="border-b pb-3 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{team.team_name}</h2>
          <p className="text-xs text-slate-500">
            {team.is_registered_club ? 'Registered Club' : 'Indigenous / Ad-Hoc Squad'} • {tournament.name}
          </p>
        </div>
        {isKickoffLocked ? (
          <span className="flex items-center gap-1 text-xs font-semibold bg-amber-100 text-amber-800 px-2.5 py-1 rounded-full">
            <Lock className="w-3.5 h-3.5" /> Kickoff Locked
          </span>
        ) : (
          <span className="flex items-center gap-1 text-xs font-semibold bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full">
            <UserCheck className="w-3.5 h-3.5" /> Roster Open
          </span>
        )}
      </div>

      {!isAuthorizedOfficial && (
        <div className="flex items-center gap-2 p-3 bg-red-50 text-red-700 rounded-lg text-xs">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>View-only mode: Only authorized officials for {team.team_name} can edit this squad.</span>
        </div>
      )}

      {isKickoffLocked && (
        <div className="flex items-center gap-2 p-3 bg-amber-50 text-amber-800 rounded-lg text-xs">
          <Lock className="w-4 h-4 shrink-0" />
          <span>Tournament kickoff time has passed. Team names, coaching staff, and player rosters are permanently locked.</span>
        </div>
      )}

      {canEdit && (
        <>
          {/* Add Player Form */}
          <form onSubmit={handleAddPlayer} className="space-y-3 bg-slate-50 p-3 rounded-lg border">
            <h3 className="text-sm font-bold text-slate-800">Register Squad Player</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                required
                placeholder="Player Full Name"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                className="border rounded-lg px-3 py-1.5 text-sm bg-white"
              />
              <input
                type="date"
                required
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="border rounded-lg px-3 py-1.5 text-sm bg-white"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <select
                value={position}
                onChange={(e) => setPosition(e.target.value as SquadPlayer['position'])}
                className="border rounded-lg px-2 py-1.5 text-sm bg-white"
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
                className="border rounded-lg px-3 py-1.5 text-sm bg-white"
              />
              <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 px-2">
                <input
                  type="checkbox"
                  checked={isCaptain}
                  onChange={(e) => setIsCaptain(e.target.checked)}
                />
                Captain
              </label>
            </div>

            <label className="flex items-start gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                required
                checked={consentGranted}
                onChange={(e) => setConsentGranted(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                Player consents to basic scouting profile collection (name, age, position, match stats) under the Kenya Data Protection Act.
              </span>
            </label>

            <button
              type="submit"
              className="w-full flex items-center justify-center gap-1.5 bg-emerald-600 text-white py-2 rounded-lg text-sm font-semibold"
            >
              <PlusCircle className="w-4 h-4" /> Add Player to Roster
            </button>
          </form>

          {/* Add Technical Staff Form */}
          <form onSubmit={handleAddStaff} className="space-y-3 bg-slate-50 p-3 rounded-lg border">
            <h3 className="text-sm font-bold text-slate-800">Register Team Official / Staff</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                required
                placeholder="Official Name"
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                className="border rounded-lg px-3 py-1.5 text-sm bg-white"
              />
              <select
                value={staffRole}
                onChange={(e) => setStaffRole(e.target.value as ClubOfficial['role'])}
                className="border rounded-lg px-2 py-1.5 text-sm bg-white"
              >
                <option value="Head Coach">Head Coach</option>
                <option value="Assistant Coach">Assistant Coach</option>
                <option value="Team Manager">Team Manager</option>
                <option value="Medic">Medic</option>
              </select>
              <input
                type="tel"
                required
                placeholder="Phone (07...)"
                value={staffPhone}
                onChange={(e) => setStaffPhone(e.target.value)}
                className="border rounded-lg px-3 py-1.5 text-sm bg-white"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-slate-800 text-white py-2 rounded-lg text-sm font-semibold"
            >
              Add Official
            </button>
          </form>
        </>
      )}

      {feedback && <p className="text-xs font-medium text-emerald-700">{feedback}</p>}

      {/* Current Locked / Live Roster Preview */}
      <div className="space-y-2">
        <h3 className="text-sm font-bold text-slate-800">Registered Squad ({team.roster.length})</h3>
        {team.roster.length === 0 ? (
          <p className="text-xs text-slate-500">No players registered yet.</p>
        ) : (
          <ul className="divide-y border rounded-lg">
            {team.roster.map((p) => (
              <li key={p.player_id} className="flex items-center justify-between px-3 py-2 text-xs">
                <span>
                  <strong className="mr-1.5">#{p.jersey_number}</strong>
                  {p.full_name} {p.is_captain && <span className="text-emerald-700 font-bold">(C)</span>}
                </span>
                <span className="font-mono text-slate-500">{p.position}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
