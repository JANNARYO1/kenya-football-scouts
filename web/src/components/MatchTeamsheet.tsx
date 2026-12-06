import React, { useState } from 'react';
import { ClipboardCheck, Plus, CheckCircle2, Clock } from 'lucide-react';
import { doc, updateDoc } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import type { Tournament, TournamentTeam, Match, MatchEvent } from '../../../shared/types';

interface Props {
  tournament: Tournament;
  match: Match;
  homeTeam: TournamentTeam;
  awayTeam: TournamentTeam;
}

export const MatchTeamsheet: React.FC<Props> = ({ tournament, match, homeTeam, awayTeam }) => {
  const currentUid = auth.currentUser?.uid || '';
  const isTournamentOfficial = tournament.official_ids.includes(currentUid);
  const isTeamOfficial =
    homeTeam.authorized_official_ids.includes(currentUid) ||
    awayTeam.authorized_official_ids.includes(currentUid);
  const isReferee = match.referee_id === currentUid;
  const canSubmit = match.status !== 'Official' && (isTournamentOfficial || isTeamOfficial || isReferee);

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
      setFeedback(nextStatus === 'Official' ? 'Match verified as Official!' : 'Submitted (Pending confirmation).');
    } catch (err: any) {
      setFeedback(`Error: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const activeRoster = eventTeamId === homeTeam.id ? homeTeam.roster : awayTeam.roster;
  return (
    <form onSubmit={handleSubmitMatch} className="max-w-lg mx-auto p-4 bg-white rounded-xl shadow border space-y-4">
      <div className="flex items-center justify-between border-b pb-3">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="w-5 h-5 text-emerald-600" />
          <h2 className="text-base font-bold text-slate-900">Digital Match Teamsheet</h2>
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100">
          {match.status === 'Official' ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <Clock className="w-3.5 h-3.5 text-amber-600" />}
          {match.status}
        </span>
      </div>

      <div className="grid grid-cols-3 items-center text-center bg-slate-900 text-white p-3 rounded-xl">
        <div>
          <p className="text-xs font-semibold truncate">{homeTeam.team_name}</p>
          <input type="number" min={0} disabled={!canSubmit} value={homeScore} onChange={(e) => setHomeScore(Number(e.target.value))} className="mt-1 w-14 text-center text-xl font-bold bg-slate-800 rounded py-1" />
        </div>
        <span className="text-xs text-slate-400 font-bold">VS</span>
        <div>
          <p className="text-xs font-semibold truncate">{awayTeam.team_name}</p>
          <input type="number" min={0} disabled={!canSubmit} value={awayScore} onChange={(e) => setAwayScore(Number(e.target.value))} className="mt-1 w-14 text-center text-xl font-bold bg-slate-800 rounded py-1" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {[
          { side: 'home' as const, team: homeTeam, lineup: homeLineup },
          { side: 'away' as const, team: awayTeam, lineup: awayLineup },
        ].map(({ side, team, lineup }) => (
          <div key={side} className="border rounded-lg p-2.5">
            <h3 className="text-xs font-bold text-slate-700 mb-2">{team.team_name} ({lineup.length})</h3>
            <div className="space-y-1 max-h-36 overflow-y-auto">
              {team.roster.map((p) => (
                <label key={p.player_id} className="flex items-center gap-2 text-xs">
                  <input type="checkbox" disabled={!canSubmit} checked={lineup.includes(p.player_id)} onChange={() => toggleLineupPlayer(side, p.player_id)} />
                  <span>#{p.jersey_number} {p.full_name}</span>
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>

      {canSubmit && (
        <div className="bg-slate-50 p-3 rounded-lg border space-y-2">
          <h3 className="text-xs font-bold text-slate-800">Log Goal / Assist / Card</h3>
          <div className="grid grid-cols-2 gap-2">
            <select value={eventTeamId} onChange={(e) => { setEventTeamId(e.target.value); setEventPlayerId(''); }} className="border rounded px-2 py-1.5 text-xs bg-white">
              <option value={homeTeam.id}>{homeTeam.team_name}</option>
              <option value={awayTeam.id}>{awayTeam.team_name}</option>
            </select>
            <select value={eventPlayerId} onChange={(e) => setEventPlayerId(e.target.value)} className="border rounded px-2 py-1.5 text-xs bg-white">
              <option value="">Select Locked Player</option>
              {activeRoster.map((p) => (
                <option key={p.player_id} value={p.player_id}>#{p.jersey_number} {p.full_name}</option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <select value={eventType} onChange={(e) => setEventType(e.target.value as MatchEvent['type'])} className="flex-1 border rounded px-2 py-1.5 text-xs bg-white">
              <option value="GOAL">Goal</option>
              <option value="ASSIST">Assist</option>
              <option value="YELLOW_CARD">Yellow Card</option>
              <option value="RED_CARD">Red Card</option>
            </select>
            <input type="number" min={1} max={120} value={eventMinute} onChange={(e) => setEventMinute(Number(e.target.value))} className="w-16 border rounded px-2 py-1.5 text-xs bg-white" />
            <button type="button" onClick={handleAddEvent} className="flex items-center gap-1 bg-slate-800 text-white px-3 py-1.5 rounded text-xs font-semibold">
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
        </div>
      )}

      {feedback && <p className="text-xs font-medium text-emerald-700">{feedback}</p>}

      {canSubmit && (
        <button type="submit" disabled={saving} className="w-full bg-emerald-600 text-white font-semibold py-2.5 rounded-lg text-sm">
          {saving ? 'Saving...' : isTournamentOfficial ? 'Publish as Official Result' : 'Submit Match Sheet'}
        </button>
      )}
    </form>
  );
};
