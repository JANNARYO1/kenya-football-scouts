import React, { useEffect, useState } from 'react';
import { Check, Minus, Plus, UserPlus, Trash2, Users, ShieldCheck, CalendarPlus } from 'lucide-react';
import { collection, addDoc, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import type { Tournament, TournamentTeam, Match } from '../../../shared/types';

export const TournamentSetup: React.FC = () => {
  const currentUid = auth.currentUser?.uid || '';

  // Create tournament state
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [startDatetime, setStartDatetime] = useState('');
  const [maxTeams, setMaxTeams] = useState(8);
  const [backupOfficialUid, setBackupOfficialUid] = useState('');
  const [officialIds, setOfficialIds] = useState<string[]>(currentUid ? [currentUid] : []);
  const [showOfficials, setShowOfficials] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  // Live tournaments, teams & matches
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [teams, setTeams] = useState<TournamentTeam[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [targetTournamentId, setTargetTournamentId] = useState('');

  // Register team slot state
  const [teamName, setTeamName] = useState('');
  const [teamOfficialUid, setTeamOfficialUid] = useState('');
  const [isRegisteredClub, setIsRegisteredClub] = useState(false);
  const [savingTeam, setSavingTeam] = useState(false);
  const [teamMsg, setTeamMsg] = useState('');

  // Schedule match fixture state
  const [homeTeamId, setHomeTeamId] = useState('');
  const [awayTeamId, setAwayTeamId] = useState('');
  const [refereeUid, setRefereeUid] = useState('');
  const [savingMatch, setSavingMatch] = useState(false);
  const [matchMsg, setMatchMsg] = useState('');

  useEffect(() => {
    const unsubT = onSnapshot(
      collection(db, 'tournaments'),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Tournament));
        setTournaments(list);
        if (!targetTournamentId && list.length > 0) {
          setTargetTournamentId(list[0].id);
        }
      },
      () => {}
    );

    const unsubTeams = onSnapshot(
      collection(db, 'tournament_teams'),
      (snap) => {
        setTeams(snap.docs.map((d) => ({ id: d.id, ...d.data() } as TournamentTeam)));
      },
      () => {}
    );

    const unsubMatches = onSnapshot(
      collection(db, 'matches'),
      (snap) => {
        setMatches(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Match)));
      },
      () => {}
    );

    return () => {
      unsubT();
      unsubTeams();
      unsubMatches();
    };
  }, [targetTournamentId]);

  const selectedTournament =
    tournaments.find((t) => t.id === targetTournamentId) || tournaments[0] || null;

  const teamsInSelected = selectedTournament
    ? teams.filter((tm) => tm.tournament_id === selectedTournament.id)
    : [];

  const matchesInSelected = selectedTournament
    ? matches.filter((m) => m.tournament_id === selectedTournament.id)
    : [];

  useEffect(() => {
    if (teamsInSelected.length >= 2) {
      if (!teamsInSelected.some((t) => t.id === homeTeamId)) {
        setHomeTeamId(teamsInSelected[0].id);
      }
      if (!teamsInSelected.some((t) => t.id === awayTeamId) || awayTeamId === homeTeamId) {
        const second = teamsInSelected.find((t) => t.id !== teamsInSelected[0].id);
        if (second) setAwayTeamId(second.id);
      }
    } else {
      setHomeTeamId('');
      setAwayTeamId('');
    }
  }, [teamsInSelected, homeTeamId, awayTeamId]);

  const isOfficialForSelected = Boolean(
    selectedTournament && currentUid && selectedTournament.official_ids.includes(currentUid)
  );
  const isFull = Boolean(
    selectedTournament && teamsInSelected.length >= selectedTournament.max_teams
  );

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
    if (!currentUid && officialIds.length === 0) {
      setStatusMsg('Tap "Sign in" at the top right before creating a tournament.');
      return;
    }
    const finalOfficials = officialIds.length > 0 ? officialIds : [currentUid];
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
      setTargetTournamentId(docRef.id);
      setStatusMsg('Tournament created. Add team slots and schedule fixtures below.');
      setName('');
      setLocation('');
    } catch (err: any) {
      setStatusMsg(`Could not save: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTournament) {
      setTeamMsg('Create a tournament first.');
      return;
    }
    if (!isOfficialForSelected) {
      setTeamMsg('Only an assigned tournament official can add team slots.');
      return;
    }
    if (isFull) {
      setTeamMsg(`All ${selectedTournament.max_teams} team slots are already filled.`);
      return;
    }

    const assignedUid = teamOfficialUid.trim() || currentUid;
    setSavingTeam(true);
    try {
      await addDoc(collection(db, 'tournament_teams'), {
        tournament_id: selectedTournament.id,
        team_name: teamName.trim(),
        is_registered_club: isRegisteredClub,
        authorized_official_ids: [assignedUid],
        staff: [],
        roster: [],
      });
      setTeamMsg(
        `Added ${teamName.trim()} (${teamsInSelected.length + 1}/${selectedTournament.max_teams} slots).`
      );
      setTeamName('');
      setTeamOfficialUid('');
      setIsRegisteredClub(false);
    } catch (err: any) {
      setTeamMsg(`Could not add team: ${err.message}`);
    } finally {
      setSavingTeam(false);
    }
  };

  const handleScheduleMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTournament) {
      setMatchMsg('Select a tournament first.');
      return;
    }
    if (!isOfficialForSelected) {
      setMatchMsg('Only an assigned tournament official can schedule matches.');
      return;
    }
    if (!homeTeamId || !awayTeamId || homeTeamId === awayTeamId) {
      setMatchMsg('Pick two different teams for home and away.');
      return;
    }

    const trimmedRef = refereeUid.trim();
    setSavingMatch(true);
    try {
      await addDoc(collection(db, 'matches'), {
        tournament_id: selectedTournament.id,
        home_team_id: homeTeamId,
        away_team_id: awayTeamId,
        ...(trimmedRef ? { referee_id: trimmedRef } : {}),
        home_score: 0,
        away_score: 0,
        home_lineup_ids: [],
        away_lineup_ids: [],
        events: [],
        status: 'Scheduled',
        confirm_count: 0,
        dispute_count: 0,
      });
      const homeLabel = teamsInSelected.find((t) => t.id === homeTeamId)?.team_name || homeTeamId;
      const awayLabel = teamsInSelected.find((t) => t.id === awayTeamId)?.team_name || awayTeamId;
      setMatchMsg(`Scheduled ${homeLabel} vs ${awayLabel}.`);
      setRefereeUid('');
    } catch (err: any) {
      setMatchMsg(`Could not schedule match: ${err.message}`);
    } finally {
      setSavingMatch(false);
    }
  };

  const getTeamName = (id: string) =>
    teamsInSelected.find((t) => t.id === id)?.team_name ||
    teams.find((t) => t.id === id)?.team_name ||
    id;

  return (
    <div className="max-w-md mx-auto space-y-6">
      {/* 1. Create Tournament Card */}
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
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Tournament name
              </label>
              <input
                type="text"
                required
                placeholder="Likoni December Super Cup"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-white border border-gray-300 focus:border-[#0F9D58] focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Venue
              </label>
              <input
                type="text"
                required
                placeholder="Likoni Grounds, Mombasa"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full bg-white border border-gray-300 focus:border-[#0F9D58] focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Number of teams
              </label>
              <div className="flex items-center justify-between border border-gray-300 rounded-xl px-3.5 py-2 bg-white">
                <span className="text-sm font-semibold text-gray-900">{maxTeams}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setMaxTeams((n) => Math.max(2, n - 2))}
                    className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100"
                    aria-label="Decrease teams"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setMaxTeams((n) => Math.min(64, n + 2))}
                    className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100"
                    aria-label="Increase teams"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <p className="text-xs text-gray-500 mt-1.5">
                Most local cups run 8 or 16 teams.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Registration closes
              </label>
              <input
                type="datetime-local"
                required
                value={startDatetime}
                onChange={(e) => setStartDatetime(e.target.value)}
                className="w-full bg-white border border-gray-300 focus:border-[#0F9D58] focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-gray-900"
              />
            </div>

            <div className="pt-1 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setShowOfficials(!showOfficials)}
                className="text-xs font-medium text-[#0F9D58] hover:underline"
              >
                {showOfficials
                  ? 'Hide tournament officials'
                  : `Manage officials (${Math.max(1, officialIds.length)}/3 assigned)`}
              </button>

              {showOfficials && (
                <div className="mt-3 space-y-2.5 bg-gray-50 p-3 rounded-xl border border-gray-200">
                  <p className="text-xs text-gray-600">
                    Add up to 2 backup officials who can verify scores if you are unavailable.
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Backup official user ID"
                      value={backupOfficialUid}
                      onChange={(e) => setBackupOfficialUid(e.target.value)}
                      disabled={officialIds.length >= 3}
                      className="flex-1 bg-white border border-gray-300 rounded-lg px-3 py-1.5 text-xs text-gray-900"
                    />
                    <button
                      type="button"
                      onClick={handleAddOfficial}
                      disabled={officialIds.length >= 3}
                      className="inline-flex items-center gap-1 bg-gray-900 text-white px-3 py-1.5 rounded-lg text-xs font-medium disabled:opacity-40"
                    >
                      <UserPlus className="w-3.5 h-3.5" /> Add
                    </button>
                  </div>
                  {officialIds.length > 0 && (
                    <ul className="space-y-1">
                      {officialIds.map((uid, idx) => (
                        <li
                          key={uid}
                          className="flex items-center justify-between text-xs bg-white px-2.5 py-1.5 rounded-lg border border-gray-200"
                        >
                          <span className="font-mono text-gray-700 truncate">
                            {uid} {idx === 0 && '(You)'}
                          </span>
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveOfficial(uid)}
                              className="text-red-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>

          {statusMsg && (
            <p className="text-xs font-medium text-[#0F9D58] bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 rounded-xl">
              {statusMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full bg-[#0F9D58] hover:bg-[#0D8A4D] text-white font-semibold py-3.5 rounded-xl text-sm shadow-xs transition"
          >
            {saving ? 'Creating...' : 'Create tournament'}
          </button>
        </form>
      </div>

      {/* 2. Register Team Slots Card */}
      <div className="space-y-3 pt-2 border-t border-gray-200">
        <div className="flex items-center justify-between px-1">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Register participating teams</h2>
            <p className="text-xs text-gray-500">
              Assign a team manager UID so they can fill their squad roster
            </p>
          </div>
          {selectedTournament && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold bg-emerald-50 text-[#0F9D58] border border-emerald-200 px-2.5 py-1 rounded-full">
              <Users className="w-3.5 h-3.5" /> {teamsInSelected.length}/{selectedTournament.max_teams}
            </span>
          )}
        </div>

        <form
          onSubmit={handleCreateTeam}
          className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-3.5"
        >
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Target tournament
            </label>
            {tournaments.length === 0 ? (
              <p className="text-xs text-gray-500 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5">
                Create a tournament above first before adding teams.
              </p>
            ) : (
              <select
                value={selectedTournament?.id || ''}
                onChange={(e) => {
                  setTargetTournamentId(e.target.value);
                  setTeamMsg('');
                  setMatchMsg('');
                }}
                className="w-full bg-white border border-gray-300 focus:border-[#0F9D58] focus:outline-none rounded-xl px-3 py-2 text-sm text-gray-900"
              >
                {tournaments.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.location})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Team / squad name
            </label>
            <input
              type="text"
              required
              disabled={!selectedTournament || isFull}
              placeholder="e.g. Likoni United FC"
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              className="w-full bg-white border border-gray-300 focus:border-[#0F9D58] focus:outline-none rounded-xl px-3.5 py-2 text-sm text-gray-900 disabled:bg-gray-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Authorized team official UID
            </label>
            <input
              type="text"
              disabled={!selectedTournament || isFull}
              placeholder={currentUid ? `Leave blank to assign yourself (${currentUid.slice(0, 8)}...)` : 'Paste team manager UID'}
              value={teamOfficialUid}
              onChange={(e) => setTeamOfficialUid(e.target.value)}
              className="w-full bg-white border border-gray-300 focus:border-[#0F9D58] focus:outline-none rounded-xl px-3.5 py-2 text-sm text-gray-900 disabled:bg-gray-100"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-gray-700">
            <input
              type="checkbox"
              checked={isRegisteredClub}
              onChange={(e) => setIsRegisteredClub(e.target.checked)}
              className="accent-[#0F9D58]"
            />
            <span>Registered FKF / county club (uncheck for indigenous / ad-hoc squad)</span>
          </label>

          {teamMsg && (
            <p className="text-xs font-medium text-[#0F9D58] bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">
              {teamMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={savingTeam || !selectedTournament || isFull}
            className="w-full inline-flex items-center justify-center gap-1.5 bg-gray-900 hover:bg-gray-800 text-white font-semibold py-3 rounded-xl text-sm disabled:opacity-40"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            {savingTeam ? 'Adding team...' : isFull ? 'Tournament slots full' : 'Add team to tournament'}
          </button>

          {teamsInSelected.length > 0 && (
            <div className="pt-3 border-t border-gray-100 space-y-1.5">
              <p className="text-xs font-semibold text-gray-700">
                Registered teams ({teamsInSelected.length}/{selectedTournament?.max_teams})
              </p>
              <ul className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden">
                {teamsInSelected.map((tm) => (
                  <li
                    key={tm.id}
                    className="flex items-center justify-between px-3 py-2 text-xs bg-gray-50"
                  >
                    <div>
                      <span className="font-semibold text-gray-900">{tm.team_name}</span>
                      <span className="block font-mono text-[11px] text-gray-500">
                        Official: {tm.authorized_official_ids[0]?.slice(0, 12)}...
                      </span>
                    </div>
                    <span className="text-[11px] font-medium text-gray-600 bg-white border border-gray-200 px-2 py-0.5 rounded">
                      {tm.roster.length} players
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </form>
      </div>

      {/* 3. Schedule Match Fixture Card */}
      <div className="space-y-3 pt-2 border-t border-gray-200">
        <div className="flex items-center justify-between px-1">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Schedule match fixture</h2>
            <p className="text-xs text-gray-500">
              Create a fixture in the matches collection for registered teams
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold bg-gray-100 text-gray-700 border border-gray-200 px-2.5 py-1 rounded-full">
            <CalendarPlus className="w-3.5 h-3.5 text-[#0F9D58]" /> {matchesInSelected.length}
          </span>
        </div>

        <form
          onSubmit={handleScheduleMatch}
          className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-3.5"
        >
          {teamsInSelected.length < 2 ? (
            <p className="text-xs text-gray-500 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5">
              Register at least 2 teams in this tournament before scheduling a match.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Home team
                  </label>
                  <select
                    value={homeTeamId}
                    onChange={(e) => setHomeTeamId(e.target.value)}
                    className="w-full bg-white border border-gray-300 focus:border-[#0F9D58] focus:outline-none rounded-xl px-3 py-2 text-sm text-gray-900"
                  >
                    {teamsInSelected.map((tm) => (
                      <option key={tm.id} value={tm.id}>
                        {tm.team_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Away team
                  </label>
                  <select
                    value={awayTeamId}
                    onChange={(e) => setAwayTeamId(e.target.value)}
                    className="w-full bg-white border border-gray-300 focus:border-[#0F9D58] focus:outline-none rounded-xl px-3 py-2 text-sm text-gray-900"
                  >
                    {teamsInSelected.map((tm) => (
                      <option key={tm.id} value={tm.id}>
                        {tm.team_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Assigned referee UID (optional)
                </label>
                <input
                  type="text"
                  placeholder="Paste referee user ID if assigned"
                  value={refereeUid}
                  onChange={(e) => setRefereeUid(e.target.value)}
                  className="w-full bg-white border border-gray-300 focus:border-[#0F9D58] focus:outline-none rounded-xl px-3.5 py-2 text-sm text-gray-900"
                />
              </div>

              {matchMsg && (
                <p className="text-xs font-medium text-[#0F9D58] bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">
                  {matchMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={savingMatch || !selectedTournament}
                className="w-full inline-flex items-center justify-center gap-1.5 bg-[#0F9D58] hover:bg-[#0D8A4D] text-white font-semibold py-3 rounded-xl text-sm disabled:opacity-40"
              >
                <CalendarPlus className="w-4 h-4" />
                {savingMatch ? 'Scheduling...' : 'Schedule match'}
              </button>
            </>
          )}

          {matchesInSelected.length > 0 && (
            <div className="pt-3 border-t border-gray-100 space-y-1.5">
              <p className="text-xs font-semibold text-gray-700">
                Scheduled matches ({matchesInSelected.length})
              </p>
              <ul className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden">
                {matchesInSelected.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between px-3 py-2 text-xs bg-gray-50"
                  >
                    <span className="font-semibold text-gray-900">
                      {getTeamName(m.home_team_id)} vs {getTeamName(m.away_team_id)}
                    </span>
                    <span className="text-[11px] font-medium text-gray-600 bg-white border border-gray-200 px-2 py-0.5 rounded">
                      {m.status}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
