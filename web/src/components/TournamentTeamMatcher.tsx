import React, { useEffect, useMemo, useState } from 'react';
import { Search, UserPlus, Check } from 'lucide-react';
import { collection, addDoc, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import type { Tournament, TournamentTeam } from '../../../shared/types';
import type { StandaloneTeam } from './TeamDirectoryRegister';

interface Props {
  tournament: Tournament;
  existingTournamentTeams: TournamentTeam[];
}

export const TournamentTeamMatcher: React.FC<Props> = ({
  tournament,
  existingTournamentTeams,
}) => {
  const currentUid = auth.currentUser?.uid || '';
  const isOfficial =
    Array.isArray(tournament.official_ids) && tournament.official_ids.includes(currentUid);

  const [registeredTeams, setRegisteredTeams] = useState<StandaloneTeam[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [addingId, setAddingId] = useState<string>('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'teams'), (snap) => {
      setRegisteredTeams(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StandaloneTeam)));
    });
    return () => unsub();
  }, []);

  const matchedTeams = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return registeredTeams.slice(0, 6);
    return registeredTeams.filter(
      (t) =>
        (t.team_name || '').toLowerCase().includes(q) ||
        (t.county || '').toLowerCase().includes(q)
    );
  }, [registeredTeams, searchTerm]);

  const isAlreadyAdded = (team: StandaloneTeam) =>
    existingTournamentTeams.some(
      (tt) =>
        tt.team_name.trim().toLowerCase() === team.team_name.trim().toLowerCase() ||
        (Array.isArray(tt.authorized_official_ids) &&
          team.owner_uid &&
          tt.authorized_official_ids.includes(team.owner_uid) &&
          tt.team_name === team.team_name)
    );

  const handleAddTeamToTournament = async (team: StandaloneTeam) => {
    if (!isOfficial) {
      setFeedback('Only a listed tournament official can add teams to this tournament.');
      return;
    }
    if (existingTournamentTeams.length >= tournament.max_teams) {
      setFeedback(`Tournament is already full (${tournament.max_teams}/${tournament.max_teams} teams).`);
      return;
    }
    if (isAlreadyAdded(team)) {
      setFeedback(`${team.team_name} is already added to ${tournament.name}.`);
      return;
    }

    setAddingId(team.id);
    setFeedback('');
    try {
      await addDoc(collection(db, 'tournament_teams'), {
        tournament_id: tournament.id,
        team_name: team.team_name,
        is_registered_club: Boolean(team.is_registered_club),
        authorized_official_ids: Array.from(
          new Set([
            ...(Array.isArray(team.authorized_official_ids) ? team.authorized_official_ids : []),
            ...(team.owner_uid ? [team.owner_uid] : []),
          ])
        ),
        staff: Array.isArray(team.staff) ? team.staff : [],
        roster: Array.isArray(team.roster) ? team.roster : [],
      });
      setFeedback(`Added ${team.team_name} (${team.roster?.length || 0} players) to ${tournament.name}.`);
    } catch (err: any) {
      setFeedback(`Could not add team: ${err.message}`);
    } finally {
      setAddingId('');
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-gray-900">Add existing teams by name</h3>
        <span className="text-[11px] font-medium text-gray-500">
          {existingTournamentTeams.length}/{tournament.max_teams} slots
        </span>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
        <input
          type="text"
          placeholder="Type team name to match..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full border border-gray-300 focus:border-[#0F9D58] focus:outline-none rounded-xl pl-9 pr-3 py-2 text-xs text-gray-900"
        />
      </div>

      {matchedTeams.length === 0 ? (
        <p className="text-xs text-gray-500 py-2">
          No registered team matches "{searchTerm}". Teams can register under the Teams tab.
        </p>
      ) : (
        <div className="divide-y divide-gray-100 border border-gray-100 rounded-xl px-3">
          {matchedTeams.map((tm) => {
            const added = isAlreadyAdded(tm);
            return (
              <div key={tm.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-gray-900 truncate">{tm.team_name}</p>
                  <p className="text-[11px] text-gray-500 truncate">
                    {tm.county || 'Grassroots'} • {tm.roster?.length || 0} players
                  </p>
                </div>

                {added ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F9D58] shrink-0">
                    <Check className="w-3.5 h-3.5" /> Added
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!isOfficial || addingId === tm.id}
                    onClick={() => handleAddTeamToTournament(tm)}
                    className="inline-flex items-center gap-1 bg-gray-900 hover:bg-gray-800 disabled:opacity-40 text-white px-2.5 py-1.5 rounded-lg text-[11px] font-semibold shrink-0"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    {addingId === tm.id ? 'Adding...' : 'Add'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {feedback && (
        <p className="text-xs font-medium text-[#0F9D58] bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">
          {feedback}
        </p>
      )}
    </div>
  );
};
