import React, { useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import { collection, addDoc } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import type { Tournament, TournamentTeam } from '../../../shared/types';

interface Props {
  tournament: Tournament;
  teams: TournamentTeam[];
  onCreated?: (matchId: string) => void;
}

export const FixtureScheduler: React.FC<Props> = ({ tournament, teams, onCreated }) => {
  const currentUid = auth.currentUser?.uid || '';
  const isOfficial = Array.isArray(tournament.official_ids) && tournament.official_ids.includes(currentUid);

  const [homeTeamId, setHomeTeamId] = useState<string>(teams[0]?.id || '');
  const [awayTeamId, setAwayTeamId] = useState<string>(teams[1]?.id || '');
  const [refereeUid, setRefereeUid] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const handleScheduleMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOfficial) {
      setStatusMsg('Only a listed tournament official can schedule fixtures.');
      return;
    }
    if (!homeTeamId || !awayTeamId || homeTeamId === awayTeamId) {
      setStatusMsg('Choose two different teams to schedule a fixture.');
      return;
    }

    setSaving(true);
    setStatusMsg('');
    try {
      const ref = await addDoc(collection(db, 'matches'), {
        tournament_id: tournament.id,
        home_team_id: homeTeamId,
        away_team_id: awayTeamId,
        ...(refereeUid.trim() ? { referee_id: refereeUid.trim() } : {}),
        home_score: 0,
        away_score: 0,
        home_lineup_ids: [],
        away_lineup_ids: [],
        events: [],
        status: 'Scheduled',
        confirm_count: 0,
        dispute_count: 0,
        synced_to_passports: false,
      });
      setRefereeUid('');
      setStatusMsg('Fixture scheduled. Open Match day to enter lineups and score.');
      onCreated?.(ref.id);
    } catch (err: any) {
      setStatusMsg(`Could not schedule fixture: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  if (teams.length < 2) {
    return (
      <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs text-xs text-gray-600">
        Register at least 2 teams in <strong>{tournament.name}</strong> before scheduling fixtures.
      </div>
    );
  }

  return (
    <form
      onSubmit={handleScheduleMatch}
      className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-3"
    >
      <div className="flex items-center gap-2">
        <CalendarPlus className="w-4 h-4 text-[#0F9D58]" />
        <h3 className="text-sm font-bold text-gray-900">Schedule match fixture</h3>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-[11px] font-medium text-gray-500 mb-1">Home team</label>
          <select
            value={homeTeamId}
            onChange={(e) => setHomeTeamId(e.target.value)}
            className="w-full border border-gray-300 rounded-xl px-2.5 py-2 text-xs text-gray-900 bg-white"
          >
            {teams.map((tm) => (
              <option key={tm.id} value={tm.id}>
                {tm.team_name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-gray-500 mb-1">Away team</label>
          <select
            value={awayTeamId}
            onChange={(e) => setAwayTeamId(e.target.value)}
            className="w-full border border-gray-300 rounded-xl px-2.5 py-2 text-xs text-gray-900 bg-white"
          >
            {teams.map((tm) => (
              <option key={tm.id} value={tm.id}>
                {tm.team_name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="block text-[11px] font-medium text-gray-500 mb-1">
          Assigned referee UID (optional)
        </label>
        <input
          type="text"
          placeholder="Referee Firebase UID"
          value={refereeUid}
          onChange={(e) => setRefereeUid(e.target.value)}
          className="w-full border border-gray-300 rounded-xl px-3 py-2 text-xs text-gray-900"
        />
      </div>

      {statusMsg && (
        <p className="text-xs font-medium text-[#0F9D58] bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">
          {statusMsg}
        </p>
      )}

      <button
        type="submit"
        disabled={saving || !isOfficial}
        className="w-full bg-gray-900 hover:bg-gray-800 disabled:opacity-40 text-white font-semibold py-2.5 rounded-xl text-xs"
      >
        {saving ? 'Scheduling...' : isOfficial ? 'Create fixture' : 'Official sign-in required'}
      </button>
    </form>
  );
};
