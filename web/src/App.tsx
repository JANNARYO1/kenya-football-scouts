import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signInAnonymously, type User } from 'firebase/auth';
import { Trophy, Users, ClipboardList, CheckSquare, IdCard, LogIn, Shield } from 'lucide-react';
import { auth } from './lib/firebase';
import { TournamentSetup } from './components/TournamentSetup';
import { TeamRosterForm } from './components/TeamRosterForm';
import { MatchTeamsheet } from './components/MatchTeamsheet';
import { FanValidationCard } from './components/FanValidationCard';
import { PlayerPassportViewer } from './components/PlayerPassportViewer';
import type { Tournament, TournamentTeam, Match } from '../../shared/types';

type Tab = 'setup' | 'roster' | 'teamsheet' | 'validate' | 'passports';

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>(() => {
    if (typeof window === 'undefined') return 'setup';
    return new URLSearchParams(window.location.search).get('passport') ? 'passports' : 'setup';
  });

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
        passport_id: 'psp_juma_omar_2004',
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
        passport_id: 'psp_hassan_mwinyi_2003',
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
    events: [
      { minute: 23, type: 'GOAL', player_id: 'plr_1', team_id: demoHomeTeam.id },
      { minute: 61, type: 'ASSIST', player_id: 'plr_2', team_id: demoAwayTeam.id },
    ],
    status: 'Pending',
    confirm_count: 4,
    dispute_count: 0,
  };

  const allTournaments = [demoTournament];
  const allTeams = [demoHomeTeam, demoAwayTeam];
  const allMatches = [demoMatch];

  return (
    <div className="min-h-screen bg-[#090D16] pitch-grid text-slate-100 pb-24">
      <header className="sticky top-0 z-20 bg-[#090D16]/90 backdrop-blur-md border-b border-slate-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-500/20">
            <Shield className="w-5 h-5 text-slate-950 fill-slate-950" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold uppercase tracking-wider text-white leading-none">
              KFS <span className="text-emerald-400">SCOUTS</span>
            </h1>
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mt-0.5">
              Kenya Grassroots Telemetry
            </p>
          </div>
        </div>

        {user ? (
          <span className="text-[11px] font-mono font-bold text-emerald-400 bg-emerald-950/60 px-2.5 py-1 rounded-lg border border-emerald-500/30">
            ID:{user.uid.slice(0, 6)}
          </span>
        ) : (
          <button
            onClick={handleQuickSignIn}
            className="flex items-center gap-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold uppercase tracking-wider px-3.5 py-2 rounded-xl shadow-md shadow-emerald-500/20"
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
        {activeTab === 'passports' && (
          <PlayerPassportViewer tournaments={allTournaments} teams={allTeams} matches={allMatches} />
        )}
      </main>

      <nav className="fixed bottom-0 inset-x-0 z-20 bg-[#0D1320]/95 backdrop-blur-md border-t border-slate-800 grid grid-cols-5 text-[10px] font-extrabold uppercase tracking-wider">
        {[
          { id: 'setup' as const, label: 'Cup Ops', icon: Trophy },
          { id: 'roster' as const, label: 'Squads', icon: Users },
          { id: 'teamsheet' as const, label: 'Matchday', icon: ClipboardList },
          { id: 'validate' as const, label: 'Verify', icon: CheckSquare },
          { id: 'passports' as const, label: 'Passports', icon: IdCard },
        ].map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`relative flex flex-col items-center py-2.5 gap-1 transition ${
                active ? 'text-emerald-400' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              {active && <span className="absolute top-0 inset-x-3 h-0.5 bg-emerald-400 rounded-full" />}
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
