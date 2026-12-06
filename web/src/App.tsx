import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signInAnonymously, type User } from 'firebase/auth';
import { Trophy, Users, ClipboardList, CheckCircle2 } from 'lucide-react';
import { auth } from './lib/firebase';
import { TournamentSetup } from './components/TournamentSetup';
import { TeamRosterForm } from './components/TeamRosterForm';
import { MatchTeamsheet } from './components/MatchTeamsheet';
import { FanValidationCard } from './components/FanValidationCard';
import type { Tournament, TournamentTeam, Match } from '../../shared/types';

type Tab = 'setup' | 'roster' | 'teamsheet' | 'validate';

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>('setup');

  useEffect(() => {
    return onAuthStateChanged(auth, (currentUser) => setUser(currentUser));
  }, []);

  const handleQuickSignIn = async () => {
    await signInAnonymously(auth);
  };

  const demoTournament: Tournament = {
    id: 'tour_likoni_2026',
    name: 'Likoni December Super Cup',
    location: 'Likoni Grounds, Mombasa',
    start_datetime: new Date(Date.now() + 86400000).toISOString(),
    max_teams: 8,
    official_ids: user ? [user.uid] : [],
    status: 'Registration_Open',
    created_at: new Date().toISOString(),
  };

  const demoHomeTeam: TournamentTeam = {
    id: 'team_likoni_united',
    tournament_id: demoTournament.id,
    team_name: 'Likoni United FC',
    is_registered_club: false,
    authorized_official_ids: user ? [user.uid] : [],
    staff: [],
    roster: [
      {
        player_id: 'plr_1',
        full_name: 'Juma Omar',
        dob: '2004-05-12',
        position: 'FWD',
        jersey_number: 9,
        is_captain: true,
        consent_granted: true,
      },
    ],
  };

  const demoAwayTeam: TournamentTeam = {
    id: 'team_shelly_beach',
    tournament_id: demoTournament.id,
    team_name: 'Shelly Beach Stars',
    is_registered_club: false,
    authorized_official_ids: [],
    staff: [],
    roster: [
      {
        player_id: 'plr_2',
        full_name: 'Hassan Mwinyi',
        dob: '2003-11-02',
        position: 'MID',
        jersey_number: 8,
        is_captain: true,
        consent_granted: true,
      },
    ],
  };

  const demoMatch: Match = {
    id: 'match_01',
    tournament_id: demoTournament.id,
    home_team_id: demoHomeTeam.id,
    away_team_id: demoAwayTeam.id,
    home_score: 2,
    away_score: 1,
    home_lineup_ids: ['plr_1'],
    away_lineup_ids: ['plr_2'],
    events: [],
    status: 'Pending',
    confirm_count: 4,
    dispute_count: 0,
  };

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
        {activeTab === 'roster' && <TeamRosterForm tournament={demoTournament} team={demoHomeTeam} />}
        {activeTab === 'teamsheet' && (
          <MatchTeamsheet tournament={demoTournament} match={demoMatch} homeTeam={demoHomeTeam} awayTeam={demoAwayTeam} />
        )}
        {activeTab === 'validate' && (
          <FanValidationCard tournament={demoTournament} match={demoMatch} homeTeamName={demoHomeTeam.team_name} awayTeamName={demoAwayTeam.team_name} />
        )}
      </main>

      <nav className="fixed bottom-0 inset-x-0 z-20 bg-white border-t border-gray-200 grid grid-cols-4 text-[11px] font-medium">
        {[
          { id: 'setup' as const, label: 'Tournaments', icon: Trophy },
          { id: 'roster' as const, label: 'Teams', icon: Users },
          { id: 'teamsheet' as const, label: 'Match day', icon: ClipboardList },
          { id: 'validate' as const, label: 'Verify', icon: CheckCircle2 },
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
