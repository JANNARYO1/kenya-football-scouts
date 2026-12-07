import React, { useState, useEffect } from 'react';
import { Check, Minus, Plus, UserPlus, Trash2, Shield } from 'lucide-react';
import { collection, addDoc, query, where, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import type { Tournament, TournamentTeam } from '../../../shared/types';

export const TournamentSetup: React.FC = () => {
  const currentUid = auth.currentUser?.uid || '';
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [startDatetime, setStartDatetime] = useState('');
  const [maxTeams, setMaxTeams] = useState(8);
  const [backupOfficialUid, setBackupOfficialUid] = useState('');
  const [officialIds, setOfficialIds] = useState<string[]>(currentUid ? [currentUid] : []);
  const [showOfficials, setShowOfficials] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [selectedTournamentId, setSelectedTournamentId] = useState('');
  const [teams, setTeams] = useState<TournamentTeam[]>([]);
  const [teamName, setTeamName] = useState('');
  const [isRegisteredClub, setIsRegisteredClub] = useState(false);
  const [teamOfficialUid, setTeamOfficialUid] = useState('');
  const [teamMsg, setTeamMsg] = useState('');

  useEffect(() => {
    if (!currentUid) return;
    const q = query(collection(db, 'tournaments'), where('official_ids', 'array-contains', currentUid));
    return onSnapshot(q, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Tournament));
      setTournaments(list);
      if (list.length > 0 && !selectedTournamentId) setSelectedTournamentId(list[0].id);
    });
  }, [currentUid]);

  useEffect(() => {
    if (!selectedTournamentId) return;
    const q = query(collection(db, 'tournament_teams'), where('tournament_id', '==', selectedTournamentId));
    return onSnapshot(q, (snap) => {
      setTeams(snap.docs.map((d) => ({ id: d.id, ...d.data() } as TournamentTeam)));
    });
  }, [selectedTournamentId]);
  const handleAddOfficial = () => {
    const trimmed = backupOfficialUid.trim();
    if (!trimmed || officialIds.includes(trimmed) || officialIds.length >= 3) return;
    setOfficialIds([...officialIds, trimmed]);
    setBackupOfficialUid('');
  };

  const handleRemoveOfficial = (uid: string) => {
    if (uid === currentUid) return;
    setOfficialIds(officialIds.filter((id) => id !== uid));
  };

  const handleCreateTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUid) {
      setStatusMsg('Tap "Sign in" at the top right first.');
      return;
    }
    const finalOfficials = officialIds.includes(currentUid) ? officialIds : [currentUid, ...officialIds].slice(0, 3);
    setSaving(true);
    try {
      const docRef = await addDoc(collection(db, 'tournaments'), {
        name: name.trim(),
        location: location.trim(),
        start_datetime: new Date(startDatetime).toISOString(),
        max_teams: Number(maxTeams),
        official_ids: finalOfficials,
        status: 'Registration_Open',
        created_at: new Date().toISOString(),
      });
      setSelectedTournamentId(docRef.id);
      setStatusMsg('Tournament created. Add your participating teams below.');
      setName('');
      setLocation('');
    } catch (err: any) {
      setStatusMsg(`Could not save: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const activeTournament = tournaments.find((t) => t.id === selectedTournamentId);
  const isLocked = activeTournament
    ? activeTournament.status !== 'Registration_Open' || new Date() >= new Date(activeTournament.start_datetime)
    : false;

  const handleAddTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTournament || isLocked) return;
    if (teams.length >= activeTournament.max_teams) {
      setTeamMsg(`All ${activeTournament.max_teams} team slots are filled.`);
      return;
    }
    const assignedUid = teamOfficialUid.trim() || currentUid;
    try {
      await addDoc(collection(db, 'tournament_teams'), {
        tournament_id: activeTournament.id,
        team_name: teamName.trim(),
        is_registered_club: isRegisteredClub,
        authorized_official_ids: [assignedUid],
        staff: [],
        roster: [],
      });
      setTeamName('');
      setTeamOfficialUid('');
      setTeamMsg(`Added ${teamName.trim()} (${teams.length + 1}/${activeTournament.max_teams}).`);
    } catch (err: any) {
      setTeamMsg(`Error: ${err.message}`);
    }
  };
  return (
    <div className="max-w-md mx-auto space-y-6">
      <div className="space-y-4">
        <div className="px-1">
          <h2 className="text-xl font-bold text-gray-900">Create tournament</h2>
          <p className="inline-flex items-center gap-1 text-xs font-medium text-[#0F9D58] mt-0.5">
            <Check className="w-3.5 h-3.5 stroke-[2.5]" /> KFS sanctioned
          </p>
        </div>

        <form onSubmit={handleCreateTournament} className="space-y-4">
          <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Tournament name</label>
              <input type="text" required placeholder="Likoni December Super Cup" value={name} onChange={(e) => setName(e.target.value)} className="w-full bg-white border border-gray-300 focus:border-[#0F9D58] focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-gray-900" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Venue</label>
              <input type="text" required placeholder="Likoni Grounds, Mombasa" value={location} onChange={(e) => setLocation(e.target.value)} className="w-full bg-white border border-gray-300 focus:border-[#0F9D58] focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-gray-900" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Number of teams</label>
              <div className="flex items-center justify-between border border-gray-300 rounded-xl px-3.5 py-2 bg-white">
                <span className="text-sm font-semibold text-gray-900">{maxTeams}</span>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => setMaxTeams((n) => Math.max(2, n - 2))} className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100"><Minus className="w-4 h-4" /></button>
                  <button type="button" onClick={() => setMaxTeams((n) => Math.min(64, n + 2))} className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100"><Plus className="w-4 h-4" /></button>
                </div>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Registration closes</label>
              <input type="datetime-local" required value={startDatetime} onChange={(e) => setStartDatetime(e.target.value)} className="w-full bg-white border border-gray-300 focus:border-[#0F9D58] focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-gray-900" />
            </div>
            <div className="pt-1 border-t border-gray-100">
              <button type="button" onClick={() => setShowOfficials(!showOfficials)} className="text-xs font-medium text-[#0F9D58] hover:underline">
                {showOfficials ? 'Hide tournament officials' : `Manage tournament officials (${Math.max(1, officialIds.length)}/3)`}
              </button>
              {showOfficials && (
                <div className="mt-3 space-y-2.5 bg-gray-50 p-3 rounded-xl border border-gray-200">
                  <div className="flex gap-2">
                    <input type="text" placeholder="Backup official user ID" value={backupOfficialUid} onChange={(e) => setBackupOfficialUid(e.target.value)} disabled={officialIds.length >= 3} className="flex-1 bg-white border border-gray-300 rounded-lg px-3 py-1.5 text-xs text-gray-900" />
                    <button type="button" onClick={handleAddOfficial} disabled={officialIds.length >= 3} className="inline-flex items-center gap-1 bg-gray-900 text-white px-3 py-1.5 rounded-lg text-xs font-medium disabled:opacity-40"><UserPlus className="w-3.5 h-3.5" /> Add</button>
                  </div>
                  <ul className="space-y-1">
                    {(officialIds.length ? officialIds : currentUid ? [currentUid] : []).map((uid, idx) => (
                      <li key={uid} className="flex items-center justify-between text-xs bg-white px-2.5 py-1.5 rounded-lg border border-gray-200">
                        <span className="font-mono text-gray-700 truncate">{uid} {idx === 0 && '(You)'}</span>
                        {idx > 0 && <button type="button" onClick={() => handleRemoveOfficial(uid)} className="text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
          {statusMsg && <p className="text-xs font-medium text-[#0F9D58] bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 rounded-xl">{statusMsg}</p>}
          <button type="submit" disabled={saving} className="w-full bg-[#0F9D58] hover:bg-[#0D8A4D] text-white font-semibold py-3.5 rounded-xl text-sm shadow-xs transition">{saving ? 'Creating...' : 'Create tournament'}</button>
        </form>
      </div>

      {tournaments.length > 0 && (
        <div className="space-y-3 pt-2 border-t border-gray-200">
          <div className="px-1">
            <h3 className="text-lg font-bold text-gray-900">Teams & team officials</h3>
            <p className="text-xs text-gray-500">Fill team slots and assign each team's authorized official before kickoff.</p>
          </div>
          <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Active tournament</label>
              <select value={selectedTournamentId} onChange={(e) => setSelectedTournamentId(e.target.value)} className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm text-gray-900 bg-white">
                {tournaments.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.max_teams} teams)</option>)}
              </select>
            </div>
            {activeTournament && (
              <>
                <div className="flex items-center justify-between text-xs text-gray-600 bg-gray-50 px-3 py-2 rounded-xl">
                  <span>Slots filled</span>
                  <span className="font-semibold text-gray-900">{teams.length} / {activeTournament.max_teams}</span>
                </div>
                {!isLocked && teams.length < activeTournament.max_teams && (
                  <form onSubmit={handleAddTeam} className="space-y-3 pt-1">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Team name</label>
                      <input type="text" required placeholder="e.g. Likoni United FC" value={teamName} onChange={(e) => setTeamName(e.target.value)} className="w-full border border-gray-300 rounded-xl px-3.5 py-2 text-sm text-gray-900" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Team official user ID (defaults to your ID)</label>
                      <input type="text" placeholder={currentUid || 'Paste team official UID'} value={teamOfficialUid} onChange={(e) => setTeamOfficialUid(e.target.value)} className="w-full border border-gray-300 rounded-xl px-3.5 py-2 text-xs font-mono text-gray-900" />
                    </div>
                    <label className="flex items-center gap-2 text-xs text-gray-600">
                      <input type="checkbox" checked={isRegisteredClub} onChange={(e) => setIsRegisteredClub(e.target.checked)} className="accent-[#0F9D58]" />
                      Formally registered FKF club
                    </label>
                    <button type="submit" className="w-full inline-flex items-center justify-center gap-1.5 bg-gray-900 hover:bg-gray-800 text-white font-semibold py-2.5 rounded-xl text-sm"><Shield className="w-4 h-4" /> Add team slot</button>
                  </form>
                )}
                {teamMsg && <p className="text-xs font-medium text-[#0F9D58] bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">{teamMsg}</p>}
                {teams.length > 0 && (
                  <div className="divide-y divide-gray-100 border-t border-gray-100 pt-2">
                    {teams.map((tm, idx) => (
                      <div key={tm.id} className="py-2 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-semibold text-gray-900">{idx + 1}. {tm.team_name}</p>
                          <p className="font-mono text-[11px] text-gray-500">Official: {tm.authorized_official_ids[0]?.slice(0, 8)}...</p>
                        </div>
                        <span className="text-gray-500">{tm.roster.length} players</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
