import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signInAnonymously, type User } from 'firebase/auth';
import { Trophy, Users, ClipboardList, CheckSquare, LogIn } from 'lucide-react';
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
    <div className="min-h-screen bg-slate-100 text-slate-900 pb-20">
      <header className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between shadow">
        <div>
          <h1 className="text-base font-extrabold tracking-tight text-emerald-400">
            KENYA FOOTBALL SCOUTS
          </h1>
          <p className="text-[11px] text-slate-400">Grassroots Tournament & Talent Verification</p>
        </div>

        {user ? (
          <span className="text-[11px] font-mono bg-slate-800 px-2.5 py-1 rounded border border-slate-700">
            UID: {user.uid.slice(0, 8)}...
          </span>
        ) : (
          <button
            onClick={handleQuickSignIn}
            className="flex items-center gap-1 bg-emerald-600 text-white text-xs font-semibold px-3 py-1.5 rounded-lg"
          >
            <LogIn className="w-3.5 h-3.5" /> Sign In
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

      <nav className="fixed bottom-0 inset-x-0 bg-white border-t grid grid-cols-4 text-[11px] font-semibold">
        <button onClick={() => setActiveTab('setup')} className={`flex flex-col items-center py-2.5 gap-1 ${activeTab === 'setup' ? 'text-emerald-600' : 'text-slate-500'}`}>
          <Trophy className="w-4 h-4" /> Tournament
        </button>
        <button onClick={() => setActiveTab('roster')} className={`flex flex-col items-center py-2.5 gap-1 ${activeTab === 'roster' ? 'text-emerald-600' : 'text-slate-500'}`}>
          <Users className="w-4 h-4" /> Squads
        </button>
        <button onClick={() => setActiveTab('teamsheet')} className={`flex flex-col items-center py-2.5 gap-1 ${activeTab === 'teamsheet' ? 'text-emerald-600' : 'text-slate-500'}`}>
          <ClipboardList className="w-4 h-4" /> Teamsheet
        </button>
        <button onClick={() => setActiveTab('validate')} className={`flex flex-col items-center py-2.5 gap-1 ${activeTab === 'validate' ? 'text-emerald-600' : 'text-slate-500'}`}>
          <CheckSquare className="w-4 h-4" /> Verify
        </button>
      </nav>
    </div>
  );
}

export default App;
