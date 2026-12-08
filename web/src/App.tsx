import React, { useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInAnonymously,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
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
  const [showAuthPanel, setShowAuthPanel] = useState<boolean>(false);
  const [authEmail, setAuthEmail] = useState<string>('');
  const [authPassword, setAuthPassword] = useState<string>('');
  const [authNotice, setAuthNotice] = useState<string>('');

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

  const handleEmailAuth = async (mode: 'login' | 'register') => {
    setAuthNotice('');
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, authEmail.trim(), authPassword);
        setAuthNotice('Signed in. Your official or player account UID is active.');
      } else {
        await createUserWithEmailAndPassword(auth, authEmail.trim(), authPassword);
        setAuthNotice('Account created. Share your UID if you are joining as a Tournament Official.');
      }
      setShowAuthPanel(false);
    } catch (e: any) {
      setAuthNotice(e.message);
    }
  };

  const handleGoogleAuth = async () => {
    setAuthNotice('');
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
      setAuthNotice('Signed in with Google.');
      setShowAuthPanel(false);
    } catch (e: any) {
      setAuthNotice(e.message);
    }
  };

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
        <button
          type="button"
          onClick={() => setShowAuthPanel((v) => !v)}
          className="text-xs font-medium bg-white/15 hover:bg-white/25 px-3 py-1.5 rounded-full"
        >
          {user ? `Account (${user.uid.slice(0, 6)})` : 'Sign in'}
        </button>
      </header>

      <main className="p-4 space-y-4">
        {showAuthPanel && (
          <div className="max-w-md mx-auto bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-gray-900">Account & official sign-in</h2>
              <button
                type="button"
                onClick={() => setShowAuthPanel(false)}
                className="text-xs text-gray-500"
              >
                Close
              </button>
            </div>
            <p className="text-xs text-gray-600">
              Sign in as a Tournament Official (up to 3 per tournament), Team Official, or Player.
            </p>
            {user && (
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] text-gray-500">Your Official / User UID</p>
                  <p className="text-xs font-mono text-gray-900 truncate">{user.uid}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(user.uid);
                    setAuthNotice('Copied your UID to clipboard.');
                  }}
                  className="text-xs font-semibold bg-gray-900 text-white px-2.5 py-1.5 rounded-lg shrink-0"
                >
                  Copy UID
                </button>
              </div>
            )}
            <input
              type="email"
              placeholder="Official or player email"
              value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)}
              className="w-full border border-gray-300 rounded-xl px-3 py-2 text-xs text-gray-900"
            />
            <input
              type="password"
              placeholder="Password (6+ characters)"
              value={authPassword}
              onChange={(e) => setAuthPassword(e.target.value)}
              className="w-full border border-gray-300 rounded-xl px-3 py-2 text-xs text-gray-900"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleEmailAuth('login')}
                className="bg-[#0F9D58] text-white font-semibold py-2 rounded-xl text-xs"
              >
                Official / User Log in
              </button>
              <button
                type="button"
                onClick={() => handleEmailAuth('register')}
                className="bg-gray-900 text-white font-semibold py-2 rounded-xl text-xs"
              >
                Create account
              </button>
            </div>
            <button
              type="button"
              onClick={handleGoogleAuth}
              className="w-full border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 font-semibold py-2 rounded-xl text-xs"
            >
              Continue with Google
            </button>
            <div className="flex items-center justify-between pt-1 text-xs">
              <button
                type="button"
                onClick={handleQuickSignIn}
                className="text-gray-600 underline"
              >
                Quick guest sign-in
              </button>
              {user && (
                <button
                  type="button"
                  onClick={() => signOut(auth)}
                  className="text-red-600 font-medium"
                >
                  Sign out
                </button>
              )}
            </div>
            {authNotice && (
              <p className="text-xs font-medium text-[#0F9D58] bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">
                {authNotice}
              </p>
            )}
          </div>
        )}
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

      <nav className="fixed bottom-0 inset-x-0 z-20 bg-white border-t border-gray-200 grid {user?.uid === PRIMARY_ADMIN_UID ? 'grid-cols-6' : 'grid-cols-5'} text-[11px] font-medium">
        {[
          { id: 'setup' as const, label: 'Tournaments', icon: Trophy },
          { id: 'roster' as const, label: 'Teams', icon: Users },
          { id: 'teamsheet' as const, label: 'Match day', icon: ClipboardList },
          { id: 'validate' as const, label: 'Verify', icon: CheckCircle2 },
          { id: 'passport' as const, label: 'Passport', icon: UserCheck },
          ...(user?.uid === PRIMARY_ADMIN_UID ? [{ id: 'admin' as const, label: 'Admin', icon: Shield }] : []),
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
