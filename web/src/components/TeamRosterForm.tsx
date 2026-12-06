import React, { useState } from 'react';
import { Lock, UserCheck, PlusCircle, ShieldAlert, Shirt } from 'lucide-react';
import { doc, updateDoc, arrayUnion } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import type { Tournament, TournamentTeam, SquadPlayer, ClubOfficial } from '../../../shared/types';

interface Props {
  tournament: Tournament;
  team: TournamentTeam;
}

const POS_STYLES: Record<SquadPlayer['position'], string> = {
  GK: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  DEF: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  MID: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  FWD: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
};

export const TeamRosterForm: React.FC<Props> = ({ tournament, team }) => {
  const currentUid = auth.currentUser?.uid || '';
  const isKickoffLocked =
    tournament.status !== 'Registration_Open' || new Date() >= new Date(tournament.start_datetime);
  const isAuthorizedOfficial = team.authorized_official_ids.includes(currentUid);
  const canEdit = !isKickoffLocked && isAuthorizedOfficial;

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
      await updateDoc(doc(db, 'tournament_teams', team.id), { roster: arrayUnion(newPlayer) });
      setPlayerName('');
      setDob('');
      setIsCaptain(false);
      setConsentGranted(false);
      setFeedback(`SIGNED #${newPlayer.jersey_number} ${newPlayer.full_name.toUpperCase()}`);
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
      setFeedback(`ADDED ${newStaff.role.toUpperCase()}: ${newStaff.full_name}`);
    } catch (err: any) {
      setFeedback(`Error: ${err.message}`);
    }
  };

  return (
    <div className="max-w-lg mx-auto bg-[#111827] border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
      {/* Club Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-emerald-950/50 to-slate-900 p-4 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-emerald-500 text-slate-950 font-display font-extrabold text-xl flex items-center justify-center shadow-md">
            {team.team_name.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <h2 className="text-xl font-extrabold uppercase text-white leading-tight">
              {team.team_name}
            </h2>
            <p className="text-[11px] uppercase tracking-wider text-slate-400">
              {team.is_registered_club ? 'Registered Club' : 'Grassroots Squad'} • {tournament.name}
            </p>
          </div>
        </div>

        {isKickoffLocked ? (
          <span className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2.5 py-1 rounded-full">
            <Lock className="w-3 h-3" /> Locked
          </span>
        ) : (
          <span className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2.5 py-1 rounded-full">
            <UserCheck className="w-3 h-3" /> Open
          </span>
        )}
      </div>

      <div className="p-4 space-y-4">
        {!isAuthorizedOfficial && (
          <div className="flex items-center gap-2 p-3 bg-rose-950/50 border border-rose-500/30 text-rose-300 rounded-xl text-xs">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>Sign in as an authorized {team.team_name} official to modify this squad.</span>
          </div>
        )}

        {/* Active Squad Sheet */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Shirt className="w-3.5 h-3.5 text-emerald-400" /> Matchday Squad ({team.roster.length})
            </h3>
            <span className="text-[10px] font-mono text-slate-500">VERIFIED ROSTER</span>
          </div>

          <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl bg-[#090D16] overflow-hidden">
            {team.roster.map((p) => (
              <div key={p.player_id} className="flex items-center justify-between px-3 py-2.5">
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 font-display font-extrabold text-base text-white flex items-center justify-center tabular-nums">
                    {p.jersey_number}
                  </span>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold text-white">{p.full_name}</span>
                      {p.is_captain && (
                        <span className="w-4 h-4 rounded bg-amber-400 text-slate-950 text-[10px] font-black flex items-center justify-center">
                          C
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-mono text-slate-500">DOB: {p.dob}</span>
                  </div>
                </div>
                <span
                  className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded border ${
                    POS_STYLES[p.position]
                  }`}
                >
                  {p.position}
                </span>
              </div>
            ))}
          </div>
        </div>

        {canEdit && (
          <>
            <form
              onSubmit={handleAddPlayer}
              className="space-y-3 bg-[#090D16] p-3.5 rounded-xl border border-slate-800"
            >
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
                + Register Squad Player
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  placeholder="Player Full Name"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  className="bg-[#111827] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                />
                <input
                  type="date"
                  required
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="bg-[#111827] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white [color-scheme:dark]"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <select
                  value={position}
                  onChange={(e) => setPosition(e.target.value as SquadPlayer['position'])}
                  className="bg-[#111827] border border-slate-700 rounded-lg px-2 py-2 text-xs font-bold text-white"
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
                  placeholder="Kit #"
                  value={jersey}
                  onChange={(e) => setJersey(Number(e.target.value))}
                  className="bg-[#111827] border border-slate-700 rounded-lg px-3 py-2 text-xs font-bold text-white tabular-nums"
                />
                <label className="flex items-center justify-center gap-1.5 text-xs font-bold text-amber-300 bg-[#111827] border border-slate-700 rounded-lg px-2">
                  <input
                    type="checkbox"
                    checked={isCaptain}
                    onChange={(e) => setIsCaptain(e.target.checked)}
                    className="accent-amber-400"
                  />
                  Captain
                </label>
              </div>

              <label className="flex items-start gap-2 text-[11px] text-slate-400 leading-snug">
                <input
                  type="checkbox"
                  required
                  checked={consentGranted}
                  onChange={(e) => setConsentGranted(e.target.checked)}
                  className="mt-0.5 accent-emerald-500"
                />
                <span>
                  Player consents to scouting stats & age profile under the Kenya Data Protection Act.
                </span>
              </label>

              <button
                type="submit"
                className="w-full flex items-center justify-center gap-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 py-2.5 rounded-xl text-xs font-extrabold uppercase tracking-wider"
              >
                <PlusCircle className="w-4 h-4" /> Add Player to Squad
              </button>
            </form>

            <form
              onSubmit={handleAddStaff}
              className="space-y-2.5 bg-[#090D16] p-3.5 rounded-xl border border-slate-800"
            >
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                + Technical Bench / Official
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  placeholder="Official Name"
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  className="bg-[#111827] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                />
                <select
                  value={staffRole}
                  onChange={(e) => setStaffRole(e.target.value as ClubOfficial['role'])}
                  className="bg-[#111827] border border-slate-700 rounded-lg px-2 py-2 text-xs text-white"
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
                  className="bg-[#111827] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                />
              </div>
              <button
                type="submit"
                className="w-full bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white py-2 rounded-xl text-xs font-bold uppercase tracking-wider"
              >
                Register Official
              </button>
            </form>
          </>
        )}

        {feedback && (
          <div className="text-xs font-bold uppercase text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-3 py-2 rounded-lg">
            {feedback}
          </div>
        )}
      </div>
    </div>
  );
};
