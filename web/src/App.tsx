import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signInAnonymously, type User } from 'firebase/auth';
import { collection, onSnapshot, query } from 'firebase/firestore';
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
  const [liveTournaments, setLiveTournaments] = useState<Tournament[]>([]);
  const [liveTeams, setLiveTeams] = useState<TournamentTeam[]>([]);
  const [liveMatches, setLiveMatches] = useState<Match[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<string>('');
  const [selectedMatchId, setSelectedMatchId] = useState<string>('');

  useEffect(() => {
    return onAuthStateChanged(auth, (currentUser) => setUser(currentUser));
  }, []);

  useEffect(() => {
    const unsubT = onSnapshot(query(collection(db, 'tournaments')), (snap) => {
      setLiveTournaments(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Tournament)));
    });
    const unsubTeams = onSnapshot(query(collection(db, 'tournament_teams')), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as TournamentTeam));
      setLiveTeams(list);
      if (list.length > 0 && !selectedTeamId) setSelectedTeamId(list[0].id);
    });
    const unsubMatches = onSnapshot(query(collection(db, 'matches')), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Match));
      setLiveMatches(list);
      if (list.length > 0 && !selectedMatchId) setSelectedMatchId(list[0].id);
    });
    return () => { unsubT(); unsubTeams(); unsubMatches(); };
  }, []);

  const handleQuickSignIn = async () => {
    try { await signInAnonymously(auth); } catch (e: any) { alert(e.message); }
  };

  const demoTournament: Tournament = {
    id: 'tour_likoni_2026', name: 'Likoni December Super Cup', location: 'Likoni Grounds, Mombasa',
    start_datetime: new Date(Date.now() + 86400000).toISOString(), max_teams: 8,
    official_ids: user ? [user.uid] : [], status: 'Registration_Open', created_at: new Date().toISOString(),
  };

  const demoHomeTeam: TournamentTeam = {
    id: 'team_likoni_united', tournament_id: demoTournament.id, team_name: 'Likoni United FC',
    is_registered_club: false, authorized_official_ids: user ? [user.uid] : [], staff: [],
    roster: [{ player_id: 'plr_1', full_name: 'Juma Omar', dob: '2004-05-12', position: 'FWD', jersey_number: 9, is_captain: true, consent_granted: true }],
  };

  const demoAwayTeam: TournamentTeam = {
    id: 'team_shelly_beach', tournament_id: demoTournament.id, team_name: 'Shelly Beach Stars',
    is_registered_club: false, authorized_official_ids: [], staff: [],
    roster: [{ player_id: 'plr_2', full_name: 'Hassan Mwinyi', dob: '2003-11-02', position: 'MID', jersey_number: 8, is_captain: true, consent_granted: true }],
  };

  const demoMatch: Match = {
    id: 'match_01', tournament_id: demoTournament.id, home_team_id: demoHomeTeam.id, away_team_id: demoAwayTeam.id,
    home_score: 2, away_score: 1, home_lineup_ids: ['plr_1'], away_lineup_ids: ['plr_2'], events: [],
    status: 'Pending', confirm_count: 4, dispute_count: 0,
  };
  const activeTeam = liveTeams.find((t) => t.id === selectedTeamId) || liveTeams[0] || demoHomeTeam;
  const activeTeamTournament =
    liveTournaments.find((tr) => tr.id === activeTeam.tournament_id) || liveTournaments[0] || demoTournament;

  const activeMatch = liveMatches.find((m) => m.id === selectedMatchId) || liveMatches[0] || demoMatch;
  const matchTournament =
    liveTournaments.find((tr) => tr.id === activeMatch.tournament_id) || liveTournaments[0] || demoTournament;
  const matchHomeTeam =
    liveTeams.find((t) => t.id === activeMatch.home_team_id) || liveTeams[0] || demoHomeTeam;
  const matchAwayTeam =
    liveTeams.find((t) => t.id === activeMatch.away_team_id) || liveTeams[1] || demoAwayTeam;
  const tournamentTeams = liveTeams.filter((t) => t.tournament_id === matchTournament.id);

  const getTeamLabel = (id: string) => liveTeams.find((t) => t.id === id)?.team_name || id;

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-gray-900 pb-24">
      <header className="sticky top-0 z-20 bg-[#0F9D58] text-white px-4 py-3.5 flex items-center justify-between">
        <span className="text-base font-bold tracking-tight">KFS Scouts</span>
        {user ? (
          <span className="text-xs font-medium bg-white/15 px-2.5 py-1 rounded-full">{user.uid.slice(0, 6)}</span>
        ) : (
          <button onClick={handleQuickSignIn} className="text-sm font-medium text-white/95 hover:text-white">Sign in</button>
        )}
      </header>

      <main className="p-4">
        {activeTab === 'setup' && <TournamentSetup />}
        {activeTab === 'roster' && (
          <div className="max-w-md mx-auto space-y-4">
            {liveTeams.length > 0 && (
              <div className="bg-white rounded-2xl border border-gray-200/80 p-3.5 shadow-xs">
                <label className="block text-xs font-medium text-gray-600 mb-1">Select team to manage</label>
                <select value={activeTeam.id} onChange={(e) => setSelectedTeamId(e.target.value)} className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm text-gray-900 bg-white">
                  {liveTeams.map((tm) => <option key={tm.id} value={tm.id}>{tm.team_name}</option>)}
                </select>
              </div>
            )}
            <TeamRosterForm tournament={activeTeamTournament} team={activeTeam} />
          </div>
        )}
        {activeTab === 'teamsheet' && (
          <div className="max-w-md mx-auto space-y-4">
            {liveMatches.length > 0 && (
              <div className="bg-white rounded-2xl border border-gray-200/80 p-3.5 shadow-xs">
                <label className="block text-xs font-medium text-gray-600 mb-1">Select match fixture</label>
                <select value={activeMatch.id} onChange={(e) => setSelectedMatchId(e.target.value)} className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm text-gray-900 bg-white">
                  {liveMatches.map((m) => (
                    <option key={m.id} value={m.id}>
                      {getTeamLabel(m.home_team_id)} vs {getTeamLabel(m.away_team_id)} ({m.status})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <MatchTeamsheet
              tournament={matchTournament}
              teams={tournamentTeams.length >= 2 ? tournamentTeams : liveTeams}
              match={activeMatch}
              homeTeam={matchHomeTeam}
              awayTeam={matchAwayTeam}
              onCreatedMatch={(id) => setSelectedMatchId(id)}
            />
          </div>
        )}
        {activeTab === 'validate' && (
          <div className="max-w-md mx-auto space-y-4">
            {liveMatches.length > 0 && (
              <div className="bg-white rounded-2xl border border-gray-200/80 p-3.5 shadow-xs">
                <label className="block text-xs font-medium text-gray-600 mb-1">Select match to verify</label>
                <select value={activeMatch.id} onChange={(e) => setSelectedMatchId(e.target.value)} className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm text-gray-900 bg-white">
                  {liveMatches.map((m) => (
                    <option key={m.id} value={m.id}>
                      {getTeamLabel(m.home_team_id)} {m.home_score} - {m.away_score} {getTeamLabel(m.away_team_id)} ({m.status})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <FanValidationCard
              tournament={matchTournament}
              match={activeMatch}
              homeTeamName={matchHomeTeam.team_name}
              awayTeamName={matchAwayTeam.team_name}
            />
          </div>
        )}
        {activeTab === 'passport' && <PlayerPassportForm />}
      </main>

      <nav className="fixed bottom-0 inset-x-0 z-20 bg-white border-t border-gray-200 grid grid-cols-5 text-[11px] font-medium">
        {[
          { id: 'setup' as const, label: 'Tournaments', icon: Trophy },
          { id: 'roster' as const, label: 'Teams', icon: Users },
          { id: 'teamsheet' as const, label: 'Match day', icon: ClipboardList },
          { id: 'validate' as const, label: 'Verify', icon: CheckCircle2 },
          { id: 'passport' as const, label: 'Passport', icon: UserCheck },
        ].map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button key={id} onClick={() => setActiveTab(id)} className={`flex flex-col items-center py-2.5 gap-1 ${active ? 'text-[#0F9D58] font-semibold' : 'text-gray-500'}`}>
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
