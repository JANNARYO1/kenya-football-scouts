import React, { useState } from 'react';
import { Plus } from 'lucide-react';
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
      setFeedback(nextStatus === 'Official' ? 'Match published as official.' : 'Match sheet submitted for verification.');
    } catch (err: any) {
      setFeedback(`Error: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const activeRoster = eventTeamId === homeTeam.id ? homeTeam.roster : awayTeam.roster;


  const homePhoto = homeTeam.photo_url || '/images/team-placeholder.jpg';
  const awayPhoto = awayTeam.photo_url || '/images/team-placeholder.jpg';
  const isOfficial = match.status === 'Official' || feedback.includes('official');

  return (
    <form onSubmit={handleSubmitMatch} className="max-w-md mx-auto space-y-4 pb-6 text-slate-900">
      <div className="flex items-center justify-between px-1">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Matchday</h2>
          <p className="text-xs text-slate-600 mt-0.5">{tournament.name}</p>
        </div>
        <span
          className={`text-xs font-semibold px-3 py-1 rounded-full border ${
            isOfficial
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : match.status === 'Disputed'
              ? 'bg-red-50 text-red-700 border-red-200'
              : 'bg-amber-50 text-amber-800 border-amber-200'
          }`}
        >
          {isOfficial ? 'Official • Full Time' : match.status}
        </span>
      </div>

      <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-emerald-900/10 p-4 shadow-xs space-y-4">
        <div className="grid grid-cols-3 items-center gap-2 text-center py-1">
          <div className="space-y-1.5">
            <img
              src={homePhoto}
              alt={homeTeam.team_name}
              className="w-full h-20 object-cover rounded-xl border border-slate-200/80"
            />
            <p className="text-sm font-bold text-slate-900 truncate">{homeTeam.team_name}</p>
            <input
              type="number"
              min={0}
              disabled={!canSubmit}
              value={homeScore}
              onChange={(e) => setHomeScore(Number(e.target.value))}
              className="w-16 text-center text-3xl font-extrabold border border-slate-300 rounded-xl py-1 text-slate-900 tabular-nums bg-slate-50"
            />
          </div>

          <div className="space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md">
              VS
            </span>
            <p className="text-2xl font-extrabold text-slate-900 tabular-nums pt-1">
              {homeScore} – {awayScore}
            </p>
          </div>

          <div className="space-y-1.5">
            <img
              src={awayPhoto}
              alt={awayTeam.team_name}
              className="w-full h-20 object-cover rounded-xl border border-slate-200/80"
            />
            <p className="text-sm font-bold text-slate-900 truncate">{awayTeam.team_name}</p>
            <input
              type="number"
              min={0}
              disabled={!canSubmit}
              value={awayScore}
              onChange={(e) => setAwayScore(Number(e.target.value))}
              className="w-16 text-center text-3xl font-extrabold border border-slate-300 rounded-xl py-1 text-slate-900 tabular-nums bg-slate-50"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100">
          {[
            { side: 'home' as const, team: homeTeam, lineup: homeLineup },
            { side: 'away' as const, team: awayTeam, lineup: awayLineup },
          ].map(({ side, team, lineup }) => (
            <div key={side}>
              <h3 className="text-xs font-semibold text-slate-800 mb-2">
                {team.team_name} ({lineup.length})
              </h3>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {team.roster.map((p) => (
                  <label key={p.player_id} className="flex items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      disabled={!canSubmit}
                      checked={lineup.includes(p.player_id)}
                      onChange={() => toggleLineupPlayer(side, p.player_id)}
                      className="accent-emerald-700"
                    />
                    <span className="truncate">#{p.jersey_number} {p.full_name}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>

        {canSubmit && (
          <div className="pt-3 border-t border-slate-100 space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-800">Record goal, assist or card</h3>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={eventTeamId}
                onChange={(e) => {
                  setEventTeamId(e.target.value);
                  setEventPlayerId('');
                }}
                className="border border-slate-300 rounded-xl px-2.5 py-2 text-xs text-slate-900 bg-white"
              >
                <option value={homeTeam.id}>{homeTeam.team_name}</option>
                <option value={awayTeam.id}>{awayTeam.team_name}</option>
              </select>
              <select
                value={eventPlayerId}
                onChange={(e) => setEventPlayerId(e.target.value)}
                className="border border-slate-300 rounded-xl px-2.5 py-2 text-xs text-slate-900 bg-white"
              >
                <option value="">Select player</option>
                {activeRoster.map((p) => (
                  <option key={p.player_id} value={p.player_id}>
                    #{p.jersey_number} {p.full_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value as MatchEvent['type'])}
                className="flex-1 border border-slate-300 rounded-xl px-2.5 py-2 text-xs text-slate-900 bg-white"
              >
                <option value="GOAL">Goal</option>
                <option value="ASSIST">Assist</option>
                <option value="YELLOW_CARD">Yellow card</option>
                <option value="RED_CARD">Red card</option>
              </select>
              <input
                type="number"
                min={1}
                max={120}
                value={eventMinute}
                onChange={(e) => setEventMinute(Number(e.target.value))}
                className="w-16 border border-slate-300 rounded-xl px-2.5 py-2 text-xs text-slate-900"
              />
              <button
                type="button"
                onClick={handleAddEvent}
                className="inline-flex items-center gap-1 bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-2 rounded-xl text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
          </div>
        )}
      </div>

      {isOfficial && (
        <div className="bg-emerald-50/90 border border-emerald-200 rounded-2xl p-3.5 space-y-1">
          <p className="text-xs font-bold text-emerald-900">Full-time downstream updates</p>
          <p className="text-xs text-emerald-800">
            Match recorded -&gt; Standings updated -&gt; Player records updated -&gt; Passport history updated
          </p>
        </div>
      )}

      {feedback && (
        <p className="text-xs font-medium text-emerald-900 bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 rounded-xl">
          {feedback}
        </p>
      )}

      {canSubmit && (
        <button
          type="submit"
          disabled={saving}
          className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-semibold py-3.5 rounded-xl text-sm shadow-xs"
        >
          {saving ? 'Saving...' : isTournamentOfficial ? 'Publish official result' : 'Submit match sheet'}
        </button>
      )}
    </form>
  );
};
