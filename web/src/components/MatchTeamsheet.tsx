import React, { useState } from 'react';
import { ClipboardCheck, Plus, CheckCircle2, Radio } from 'lucide-react';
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
      setFeedback(nextStatus === 'Official' ? 'OFFICIAL FULL-TIME RESULT PUBLISHED' : 'SUBMITTED • AWAITING VERIFICATION');
    } catch (err: any) {
      setFeedback(`Error: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const activeRoster = eventTeamId === homeTeam.id ? homeTeam.roster : awayTeam.roster;

  return (
    <form onSubmit={handleSubmitMatch} className="max-w-lg mx-auto bg-[#111827] border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
      {/* Jumbotron Scoreboard */}
      <div className="bg-gradient-to-b from-emerald-950/70 to-[#090D16] p-4 border-b border-slate-800">
        <div className="flex items-center justify-between mb-3">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-emerald-400">
            <Radio className="w-3.5 h-3.5 animate-pulse" /> Match Center
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-slate-800 text-amber-300 border border-slate-700">
            {match.status === 'Official' && <CheckCircle2 className="w-3 h-3 text-emerald-400" />}
            {match.status}
          </span>
        </div>

        <div className="grid grid-cols-3 items-center text-center gap-2">
          <div>
            <div className="w-10 h-10 mx-auto mb-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 font-display font-extrabold text-base text-emerald-300 flex items-center justify-center">
              {homeTeam.team_name.slice(0, 3).toUpperCase()}
            </div>
            <p className="text-xs font-bold text-white truncate">{homeTeam.team_name}</p>
          </div>

          <div className="flex items-center justify-center gap-2">
            <input
              type="number"
              min={0}
              disabled={!canSubmit}
              value={homeScore}
              onChange={(e) => setHomeScore(Number(e.target.value))}
              className="w-12 h-14 text-center font-display text-4xl font-extrabold bg-[#111827] border border-slate-700 rounded-xl text-white tabular-nums"
            />
            <span className="font-display text-2xl font-bold text-slate-600">:</span>
            <input
              type="number"
              min={0}
              disabled={!canSubmit}
              value={awayScore}
              onChange={(e) => setAwayScore(Number(e.target.value))}
              className="w-12 h-14 text-center font-display text-4xl font-extrabold bg-[#111827] border border-slate-700 rounded-xl text-white tabular-nums"
            />
          </div>

          <div>
            <div className="w-10 h-10 mx-auto mb-1.5 rounded-xl bg-sky-500/20 border border-sky-500/40 font-display font-extrabold text-base text-sky-300 flex items-center justify-center">
              {awayTeam.team_name.slice(0, 3).toUpperCase()}
            </div>
            <p className="text-xs font-bold text-white truncate">{awayTeam.team_name}</p>
          </div>
        </div>
      </div>

      <div className="p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { side: 'home' as const, team: homeTeam, lineup: homeLineup },
            { side: 'away' as const, team: awayTeam, lineup: awayLineup },
          ].map(({ side, team, lineup }) => (
            <div key={side} className="bg-[#090D16] border border-slate-800 rounded-xl p-3">
              <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-2">
                {team.team_name} XI ({lineup.length})
              </h3>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {team.roster.map((p) => (
                  <label key={p.player_id} className="flex items-center gap-2 text-xs text-slate-200">
                    <input
                      type="checkbox"
                      disabled={!canSubmit}
                      checked={lineup.includes(p.player_id)}
                      onChange={() => toggleLineupPlayer(side, p.player_id)}
                      className="accent-emerald-500"
                    />
                    <span className="font-mono text-emerald-400 font-bold">#{p.jersey_number}</span>
                    <span className="truncate">{p.full_name}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>

        {canSubmit && (
          <div className="bg-[#090D16] p-3.5 rounded-xl border border-slate-800 space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
              <ClipboardCheck className="w-3.5 h-3.5" /> Match Timeline Event
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={eventTeamId}
                onChange={(e) => {
                  setEventTeamId(e.target.value);
                  setEventPlayerId('');
                }}
                className="bg-[#111827] border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white"
              >
                <option value={homeTeam.id}>{homeTeam.team_name}</option>
                <option value={awayTeam.id}>{awayTeam.team_name}</option>
              </select>
              <select
                value={eventPlayerId}
                onChange={(e) => setEventPlayerId(e.target.value)}
                className="bg-[#111827] border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white"
              >
                <option value="">Locked Player...</option>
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
                className="flex-1 bg-[#111827] border border-slate-700 rounded-lg px-2.5 py-2 text-xs font-bold text-white"
              >
                <option value="GOAL">⚽ GOAL</option>
                <option value="ASSIST">👟 ASSIST</option>
                <option value="YELLOW_CARD">🟨 YELLOW CARD</option>
                <option value="RED_CARD">🟥 RED CARD</option>
              </select>
              <input
                type="number"
                min={1}
                max={120}
                value={eventMinute}
                onChange={(e) => setEventMinute(Number(e.target.value))}
                className="w-16 bg-[#111827] border border-slate-700 rounded-lg px-2.5 py-2 text-xs font-bold text-white tabular-nums"
              />
              <button
                type="button"
                onClick={handleAddEvent}
                className="flex items-center gap-1 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white px-3 py-2 rounded-lg text-xs font-extrabold uppercase"
              >
                <Plus className="w-3.5 h-3.5 text-emerald-400" /> Log
              </button>
            </div>
          </div>
        )}

        {feedback && (
          <div className="text-xs font-bold uppercase text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-3 py-2 rounded-lg">
            {feedback}
          </div>
        )}

        {canSubmit && (
          <button
            type="submit"
            disabled={saving}
            className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display text-lg font-extrabold uppercase tracking-wider py-3 rounded-xl shadow-lg shadow-emerald-500/20"
          >
            {saving ? 'Transmitting...' : isTournamentOfficial ? 'Publish Official Scoreline' : 'Submit Match Sheet'}
          </button>
        )}
      </div>
    </form>
  );
};
