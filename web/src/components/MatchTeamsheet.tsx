import { syncOfficialMatchToPassports } from '../lib/syncPlayerStats';
import React, { useState, useEffect } from 'react';
import { Plus, CalendarPlus } from 'lucide-react';
import { doc, updateDoc, addDoc, collection } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import type { Tournament, TournamentTeam, Match, MatchEvent } from '../../../shared/types';

interface Props {
  tournament: Tournament;
  teams: TournamentTeam[];
  match: Match;
  homeTeam: TournamentTeam;
  awayTeam: TournamentTeam;
  onCreatedMatch?: (matchId: string) => void;
}

export const MatchTeamsheet: React.FC<Props> = ({
  tournament,
  teams,
  match,
  homeTeam,
  awayTeam,
  onCreatedMatch,
}) => {
  const currentUid = auth.currentUser?.uid || '';
  const isTournamentOfficial = tournament.official_ids.includes(currentUid);
  const isTeamOfficial =
    homeTeam.authorized_official_ids.includes(currentUid) ||
    awayTeam.authorized_official_ids.includes(currentUid);
  const isReferee = match.referee_id === currentUid;
  const canSubmit = match.status !== 'Official' && (isTournamentOfficial || isTeamOfficial || isReferee);

  // Fixture scheduler state (for Tournament Officials)
  const [newHomeId, setNewHomeId] = useState<string>(teams[0]?.id || '');
  const [newAwayId, setNewAwayId] = useState<string>(teams[1]?.id || '');
  const [creatingFixture, setCreatingFixture] = useState(false);

  // Active match sheet state
  const [homeLineup, setHomeLineup] = useState<string[]>(match.home_lineup_ids || []);
  const [awayLineup, setAwayLineup] = useState<string[]>(match.away_lineup_ids || []);
  const [homeScore, setHomeScore] = useState<number>(match.home_score || 0);
  const [awayScore, setAwayScore] = useState<number>(match.away_score || 0);
  const [events, setEvents] = useState<MatchEvent[]>(match.events || []);
  const [eventTeamId, setEventTeamId] = useState<string>(homeTeam.id);
  const [eventPlayerId, setEventPlayerId] = useState<string>('');
  const [eventType, setEventType] = useState<MatchEvent['type']>('GOAL');
  const [eventMinute, setEventMinute] = useState<number>(45);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    setHomeLineup(match.home_lineup_ids || []);
    setAwayLineup(match.away_lineup_ids || []);
    setHomeScore(match.home_score || 0);
    setAwayScore(match.away_score || 0);
    setEvents(match.events || []);
    setEventTeamId(homeTeam.id);
    setEventPlayerId('');
    setFeedback('');
  }, [match.id, homeTeam.id]);

  useEffect(() => {
    if (teams.length >= 2 && !newHomeId) {
      setNewHomeId(teams[0].id);
      setNewAwayId(teams[1].id);
    }
  }, [teams]);
  const handleCreateFixture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isTournamentOfficial || !newHomeId || !newAwayId || newHomeId === newAwayId) return;
    setCreatingFixture(true);
    try {
      const ref = await addDoc(collection(db, 'matches'), {
        tournament_id: tournament.id,
        home_team_id: newHomeId,
        away_team_id: newAwayId,
        home_score: 0,
        away_score: 0,
        home_lineup_ids: [],
        away_lineup_ids: [],
        events: [],
        status: 'Scheduled',
        confirm_count: 0,
        dispute_count: 0,
      });
      if (onCreatedMatch) onCreatedMatch(ref.id);
      setFeedback('Fixture scheduled and ready for lineup selection.');
    } catch (err: any) {
      setFeedback(`Error: ${err.message}`);
    } finally {
      setCreatingFixture(false);
    }
  };

  const toggleLineupPlayer = (side: 'home' | 'away', id: string) => {
    const setter = side === 'home' ? setHomeLineup : setAwayLineup;
    setter((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleAddEvent = () => {
    if (!eventPlayerId) return;
    setEvents([...events, { minute: Number(eventMinute), type: eventType, player_id: eventPlayerId, team_id: eventTeamId }]);
    if (eventType === 'GOAL') {
      if (eventTeamId === homeTeam.id) setHomeScore((s) => s + 1);
      if (eventTeamId === awayTeam.id) setAwayScore((s) => s + 1);
    }
  };

  const handleSubmitMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    const role = isTournamentOfficial ? 'tournament_official' : isReferee ? 'referee' : 'team_official';
    const nextStatus = isTournamentOfficial ? 'Official' : 'Pending';
    try {
      await updateDoc(doc(db, 'matches', match.id), {
        home_score: Number(homeScore),
        away_score: Number(awayScore),
        home_lineup_ids: homeLineup,
        away_lineup_ids: awayLineup,
        events,
        status: nextStatus,
        submitted_by_uid: currentUid,
        submitted_by_role: role,
        ...(isTournamentOfficial ? { verified_by_uid: currentUid } : {}),
      });
      if (nextStatus === 'Official') { await syncOfficialMatchToPassports(tournament, { ...match, home_score: Number(homeScore), away_score: Number(awayScore), home_lineup_ids: homeLineup, away_lineup_ids: awayLineup, events }); }
      setFeedback(nextStatus === 'Official' ? 'Match published as official and synced to player passports.' : 'Match sheet submitted for verification.');
    } catch (err: any) {
      setFeedback(`Error: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const activeRoster = eventTeamId === homeTeam.id ? homeTeam.roster : awayTeam.roster;

  return (
    <div className="max-w-md mx-auto space-y-5">
      {isTournamentOfficial && teams.length >= 2 && (
        <form onSubmit={handleCreateFixture} className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-3">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-gray-900">
            <CalendarPlus className="w-4 h-4 text-[#0F9D58]" /> Schedule new fixture
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select value={newHomeId} onChange={(e) => setNewHomeId(e.target.value)} className="border border-gray-300 rounded-xl px-2.5 py-2 text-xs text-gray-900 bg-white">
              {teams.map((t) => <option key={t.id} value={t.id}>{t.team_name}</option>)}
            </select>
            <select value={newAwayId} onChange={(e) => setNewAwayId(e.target.value)} className="border border-gray-300 rounded-xl px-2.5 py-2 text-xs text-gray-900 bg-white">
              {teams.map((t) => <option key={t.id} value={t.id}>{t.team_name}</option>)}
            </select>
          </div>
          <button type="submit" disabled={creatingFixture || newHomeId === newAwayId} className="w-full bg-gray-900 hover:bg-gray-800 text-white font-semibold py-2.5 rounded-xl text-xs disabled:opacity-40">
            {creatingFixture ? 'Scheduling...' : 'Create fixture'}
          </button>
        </form>
      )}
      <form onSubmit={handleSubmitMatch} className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Match day sheet</h2>
            <p className="text-xs text-gray-500 mt-0.5">{tournament.name}</p>
          </div>
          <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-gray-100 text-gray-700">
            {match.status}
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-4">
          <div className="grid grid-cols-3 items-center text-center py-2">
            <div>
              <p className="text-sm font-semibold text-gray-900 truncate">{homeTeam.team_name}</p>
              <input type="number" min={0} disabled={!canSubmit} value={homeScore} onChange={(e) => setHomeScore(Number(e.target.value))} className="mt-2 w-14 text-center text-2xl font-bold border border-gray-300 rounded-xl py-1.5 text-gray-900" />
            </div>
            <span className="text-xs font-medium text-gray-400">vs</span>
            <div>
              <p className="text-sm font-semibold text-gray-900 truncate">{awayTeam.team_name}</p>
              <input type="number" min={0} disabled={!canSubmit} value={awayScore} onChange={(e) => setAwayScore(Number(e.target.value))} className="mt-2 w-14 text-center text-2xl font-bold border border-gray-300 rounded-xl py-1.5 text-gray-900" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-gray-100">
            {[
              { side: 'home' as const, team: homeTeam, lineup: homeLineup },
              { side: 'away' as const, team: awayTeam, lineup: awayLineup },
            ].map(({ side, team, lineup }) => (
              <div key={side}>
                <h3 className="text-xs font-semibold text-gray-700 mb-2">{team.team_name} ({lineup.length})</h3>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {team.roster.length === 0 && <p className="text-[11px] text-gray-400">No players on roster yet.</p>}
                  {team.roster.map((p) => (
                    <label key={p.player_id} className="flex items-center gap-2 text-xs text-gray-700">
                      <input type="checkbox" disabled={!canSubmit} checked={lineup.includes(p.player_id)} onChange={() => toggleLineupPlayer(side, p.player_id)} className="accent-[#0F9D58]" />
                      <span className="truncate">#{p.jersey_number} {p.full_name}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {canSubmit && (
            <div className="pt-3 border-t border-gray-100 space-y-2.5">
              <h3 className="text-xs font-semibold text-gray-700">Record goal, assist or card</h3>
              <div className="grid grid-cols-2 gap-2">
                <select value={eventTeamId} onChange={(e) => { setEventTeamId(e.target.value); setEventPlayerId(''); }} className="border border-gray-300 rounded-xl px-2.5 py-2 text-xs text-gray-900 bg-white">
                  <option value={homeTeam.id}>{homeTeam.team_name}</option>
                  <option value={awayTeam.id}>{awayTeam.team_name}</option>
                </select>
                <select value={eventPlayerId} onChange={(e) => setEventPlayerId(e.target.value)} className="border border-gray-300 rounded-xl px-2.5 py-2 text-xs text-gray-900 bg-white">
                  <option value="">Select player</option>
                  {activeRoster.map((p) => <option key={p.player_id} value={p.player_id}>#{p.jersey_number} {p.full_name}</option>)}
                </select>
              </div>
              <div className="flex gap-2">
                <select value={eventType} onChange={(e) => setEventType(e.target.value as MatchEvent['type'])} className="flex-1 border border-gray-300 rounded-xl px-2.5 py-2 text-xs text-gray-900 bg-white">
                  <option value="GOAL">Goal</option>
                  <option value="ASSIST">Assist</option>
                  <option value="YELLOW_CARD">Yellow card</option>
                  <option value="RED_CARD">Red card</option>
                </select>
                <input type="number" min={1} max={120} value={eventMinute} onChange={(e) => setEventMinute(Number(e.target.value))} className="w-16 border border-gray-300 rounded-xl px-2.5 py-2 text-xs text-gray-900" />
                <button type="button" onClick={handleAddEvent} className="inline-flex items-center gap-1 bg-gray-900 text-white px-3 py-2 rounded-xl text-xs font-medium"><Plus className="w-3.5 h-3.5" /> Add</button>
              </div>
            </div>
          )}
        </div>

        {feedback && <p className="text-xs font-medium text-[#0F9D58] bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 rounded-xl">{feedback}</p>}

        {canSubmit && (
          <button type="submit" disabled={saving} className="w-full bg-[#0F9D58] hover:bg-[#0D8A4D] text-white font-semibold py-3.5 rounded-xl text-sm shadow-xs">
            {saving ? 'Saving...' : isTournamentOfficial ? 'Publish official result' : 'Submit match sheet'}
          </button>
        )}
      </form>
    </div>
  );
};
