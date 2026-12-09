import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInAnonymously, type User } from 'firebase/auth';
import { collection, onSnapshot } from 'firebase/firestore';
import { Trophy, Users, ClipboardList, CheckSquare, IdCard, LogIn, Shield } from 'lucide-react';
import { auth, db } from './lib/firebase';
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

  const [liveTournaments, setLiveTournaments] = useState<Tournament[]>([]);
  const [liveTeams, setLiveTeams] = useState<TournamentTeam[]>([]);
  const [liveMatches, setLiveMatches] = useState<Match[]>([]);

  const [selectedTournamentId, setSelectedTournamentId] = useState<string>('');
  const [selectedTeamId, setSelectedTeamId] = useState<string>('');
  const [selectedMatchId, setSelectedMatchId] = useState<string>('');

  useEffect(() => {
    return onAuthStateChanged(auth, (currentUser) => setUser(currentUser));
  }, []);

  useEffect(() => {
    const unsubTournaments = onSnapshot(
      collection(db, 'tournaments'),
      (snap) => {
        const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Tournament));
        setLiveTournaments(rows);
      },
      () => {}
    );

    const unsubTeams = onSnapshot(
      collection(db, 'tournament_teams'),
      (snap) => {
        const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() } as TournamentTeam));
        setLiveTeams(rows);
      },
      () => {}
    );

    const unsubMatches = onSnapshot(
      collection(db, 'matches'),
      (snap) => {
        const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Match));
        setLiveMatches(rows);
      },
      () => {}
    );

    return () => {
      unsubTournaments();
      unsubTeams();
      unsubMatches();
    };
  }, []);

  const handleQuickSignIn = async () => {
    await signInAnonymously(auth);
  };

  const fallbackTournament: Tournament = useMemo(
    () => ({
      id: 'tour_likoni_2026',
      name: 'Likoni December Super Cup',
      location: 'Likoni Grounds, Mombasa',
      start_datetime: new Date(Date.now() + 86400000).toISOString(),
      max_teams: 8,
      official_ids: user ? [user.uid] : [],
      status: 'Registration_Open',
      created_at: new Date().toISOString(),
    }),
    [user]
  );

  const tournaments = liveTournaments.length > 0 ? liveTournaments : [fallbackTournament];

  const activeTournament =
    tournaments.find((t) => t.id === selectedTournamentId) || tournaments[0];

  const fallbackHomeTeam: TournamentTeam = useMemo(
    () => ({
      id: 'team_likoni_united',
      tournament_id: activeTournament.id,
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
    }),
    [activeTournament.id, user]
  );

  const fallbackAwayTeam: TournamentTeam = useMemo(
    () => ({
      id: 'team_shelly_beach',
      tournament_id: activeTournament.id,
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
    }),
    [activeTournament.id]
  );

  const teamsForTournament = useMemo(() => {
    const matching = liveTeams.filter((tm) => tm.tournament_id === activeTournament.id);
    if (matching.length >= 2) return matching;
    if (matching.length === 1) return [matching[0], fallbackAwayTeam];
    return [fallbackHomeTeam, fallbackAwayTeam];
  }, [liveTeams, activeTournament.id, fallbackHomeTeam, fallbackAwayTeam]);

  const activeTeam =
    teamsForTournament.find((tm) => tm.id === selectedTeamId) || teamsForTournament[0];

  const homeTeam = teamsForTournament[0] || fallbackHomeTeam;
  const awayTeam =
    teamsForTournament.find((tm) => tm.id !== homeTeam.id) || fallbackAwayTeam;

  const fallbackMatch: Match = useMemo(
    () => ({
      id: 'match_01',
      tournament_id: activeTournament.id,
      home_team_id: homeTeam.id,
      away_team_id: awayTeam.id,
      home_score: 2,
      away_score: 1,
      home_lineup_ids: homeTeam.roster[0] ? [homeTeam.roster[0].player_id] : [],
      away_lineup_ids: awayTeam.roster[0] ? [awayTeam.roster[0].player_id] : [],
      events: [
        { minute: 23, type: 'GOAL', player_id: 'plr_1', team_id: homeTeam.id },
        { minute: 61, type: 'ASSIST', player_id: 'plr_2', team_id: awayTeam.id },
      ],
      status: 'Pending',
      confirm_count: 4,
      dispute_count: 0,
    }),
    [activeTournament.id, homeTeam, awayTeam]
  );

  const matchesForTournament = useMemo(() => {
    const matching = liveMatches.filter((m) => m.tournament_id === activeTournament.id);
    return matching.length > 0 ? matching : [fallbackMatch];
  }, [liveMatches, activeTournament.id, fallbackMatch]);

  const activeMatch =
    matchesForTournament.find((m) => m.id === selectedMatchId) || matchesForTournament[0];

  const matchHomeTeam =
    liveTeams.find((tm) => tm.id === activeMatch.home_team_id) || homeTeam;
  const matchAwayTeam =
    liveTeams.find((tm) => tm.id === activeMatch.away_team_id) || awayTeam;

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

      <main className="p-4 space-y-3">
        {tournaments.length > 1 && (
          <div className="max-w-lg mx-auto">
            <select
              value={activeTournament.id}
              onChange={(e) => {
                setSelectedTournamentId(e.target.value);
                setSelectedTeamId('');
                setSelectedMatchId('');
              }}
              className="w-full bg-[#111827] border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-white"
            >
              {tournaments.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.location})
                </option>
              ))}
            </select>
          </div>
        )}

        {activeTab === 'setup' && <TournamentSetup />}

        {activeTab === 'roster' && (
          <div className="space-y-3">
            {teamsForTournament.length > 1 && (
              <div className="max-w-md mx-auto">
                <select
                  value={activeTeam.id}
                  onChange={(e) => setSelectedTeamId(e.target.value)}
                  className="w-full bg-white border border-gray-300 rounded-xl px-3 py-2 text-xs font-semibold text-gray-900"
                >
                  {teamsForTournament.map((tm) => (
                    <option key={tm.id} value={tm.id}>
                      {tm.team_name} ({tm.roster.length} players)
                    </option>
                  ))}
                </select>
              </div>
            )}
            <TeamRosterForm tournament={activeTournament} team={activeTeam} />
          </div>
        )}

        {activeTab === 'teamsheet' && (
          <div className="space-y-3">
            {matchesForTournament.length > 1 && (
              <div className="max-w-lg mx-auto">
                <select
                  value={activeMatch.id}
                  onChange={(e) => setSelectedMatchId(e.target.value)}
                  className="w-full bg-[#111827] border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-white"
                >
                  {matchesForTournament.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.home_team_id} {m.home_score}–{m.away_score} {m.away_team_id} ({m.status})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <MatchTeamsheet
              tournament={activeTournament}
              match={activeMatch}
              homeTeam={matchHomeTeam}
              awayTeam={matchAwayTeam}
            />
          </div>
        )}

        {activeTab === 'validate' && (
          <FanValidationCard
            tournament={activeTournament}
            match={activeMatch}
            homeTeamName={matchHomeTeam.team_name}
            awayTeamName={matchAwayTeam.team_name}
          />
        )}

        {activeTab === 'passports' && (
          <PlayerPassportViewer
            tournaments={tournaments}
            teams={teamsForTournament}
            matches={matchesForTournament}
          />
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
