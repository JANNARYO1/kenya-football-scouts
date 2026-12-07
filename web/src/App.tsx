import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signInAnonymously, type User } from 'firebase/auth';
import { collection, onSnapshot, query, orderBy, limit } from 'firebase/firestore';
import { Trophy, Users, ClipboardList, CheckCircle2, UserCheck } from 'lucide-react';
import { auth, db } from './lib/firebase';
import { TournamentSetup } from './components/TournamentSetup';
import { TeamRosterForm } from './components/TeamRosterForm';
import { MatchTeamsheet } from './components/MatchTeamsheet';
import { FanValidationCard } from './components/FanValidationCard';
import { PlayerPassportForm } from './components/PlayerPassportForm';
import type { Tournament, TournamentTeam, Match } from '../../shared/types';

type Tab = 'setup' | 'roster' | 'teamsheet' | 'validate' | 'passport';

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>('setup');
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [teams, setTeams] = useState<TournamentTeam[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);

  useEffect(() => {
    return onAuthStateChanged(auth, (currentUser) => setUser(currentUser));
  }, []);

  useEffect(() => {
    const qTours = query(collection(db, 'tournaments'), orderBy('created_at', 'desc'), limit(10));
    const unsubTours = onSnapshot(qTours, (snap) => {
      setTournaments(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Tournament)));
    });

    const unsubTeams = onSnapshot(collection(db, 'tournament_teams'), (snap) => {
      setTeams(snap.docs.map((d) => ({ id: d.id, ...d.data() } as TournamentTeam)));
    });

    const unsubMatches = onSnapshot(collection(db, 'matches'), (snap) => {
      setMatches(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Match)));
    });

    return () => {
      unsubTours();
      unsubTeams();
      unsubMatches();
    };
  }, []);

  const handleQuickSignIn = async () => {
    await signInAnonymously(auth);
  };

  const activeTournament = tournaments[0];
  const activeHomeTeam = teams[0];
  const activeAwayTeam = teams[1] || teams[0];
  const activeMatch = matches[0];

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-gray-900 pb-24">
      <header className="sticky top-0 z-20 bg-[#0F9D58] text-white px-4 py-3.5 flex items-center justify-between">
        <span className="text-base font-bold tracking-tight">KFS Scouts</span>

        {user ? (
          <span className="text-xs font-medium bg-white/15 px-2.5 py-1 rounded-full">
            {user.uid.slice(0, 6)}
          </span>
        ) : (
          <button
            onClick={handleQuickSignIn}
            className="text-sm font-medium text-white/95 hover:text-white"
          >
            Sign in
          </button>
        )}
      </header>

      <main className="p-4">
        {activeTab === 'setup' && <TournamentSetup />}

        {activeTab === 'roster' && (
          activeTournament && activeHomeTeam ? (
            <TeamRosterForm tournament={activeTournament} team={activeHomeTeam} />
          ) : (
            <div className="max-w-md mx-auto bg-white rounded-2xl border border-gray-200 p-6 text-center text-sm text-gray-500">
              Create a tournament and register a team first to manage squads.
            </div>
          )
        )}

        {activeTab === 'teamsheet' && (
          activeTournament && activeMatch && activeHomeTeam && activeAwayTeam ? (
            <MatchTeamsheet
              tournament={activeTournament}
              match={activeMatch}
              homeTeam={activeHomeTeam}
              awayTeam={activeAwayTeam}
            />
          ) : (
            <div className="max-w-md mx-auto bg-white rounded-2xl border border-gray-200 p-6 text-center text-sm text-gray-500">
              No scheduled matches yet.
            </div>
          )
        )}

        {activeTab === 'validate' && (
          activeTournament && activeMatch && activeHomeTeam && activeAwayTeam ? (
            <FanValidationCard
              tournament={activeTournament}
              match={activeMatch}
              homeTeamName={activeHomeTeam.team_name}
              awayTeamName={activeAwayTeam.team_name}
            />
          ) : (
            <div className="max-w-md mx-auto bg-white rounded-2xl border border-gray-200 p-6 text-center text-sm text-gray-500">
              No match results waiting for verification.
            </div>
          )
        )}

        {activeTab === 'passport' && <PlayerPassportForm />}
      </main>

      <nav className="fixed bottom-0 inset-x-0 z-20 bg-white border-t border-gray-200 grid grid-cols-5 text-[10px] font-medium">
        {[
          { id: 'setup' as const, label: 'Tournaments', icon: Trophy },
          { id: 'roster' as const, label: 'Teams', icon: Users },
          { id: 'teamsheet' as const, label: 'Match day', icon: ClipboardList },
          { id: 'validate' as const, label: 'Verify', icon: CheckCircle2 },
          { id: 'passport' as const, label: 'Passport', icon: UserCheck },
        ].map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`flex flex-col items-center py-2.5 gap-1 ${
                active ? 'text-[#0F9D58] font-semibold' : 'text-gray-500'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default App;
