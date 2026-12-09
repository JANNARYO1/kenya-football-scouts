import React, { useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInAnonymously,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { collection, onSnapshot } from 'firebase/firestore';
import { Trophy, Users, ClipboardList, CheckCircle2, UserCheck, Shield } from 'lucide-react';
import { auth, db } from './lib/firebase';
import { TournamentSetup } from './components/TournamentSetup';
import { TournamentStandings } from './components/TournamentStandings';
import { FixtureScheduler } from './components/FixtureScheduler';
import { TournamentTeamMatcher } from './components/TournamentTeamMatcher';
import { TeamRosterForm } from './components/TeamRosterForm';
import { TeamDirectoryRegister } from './components/TeamDirectoryRegister';
import { MatchTeamsheet } from './components/MatchTeamsheet';
import { FanValidationCard } from './components/FanValidationCard';
import { PlayerPassportForm } from './components/PlayerPassportForm';
import { ScoutDirectory } from './components/ScoutDirectory';
import { AdminConsole, PRIMARY_ADMIN_UID } from './components/AdminConsole';
import type { Tournament, TournamentTeam, Match } from '../../shared/types';

type Tab = 'setup' | 'roster' | 'teamsheet' | 'validate' | 'passport' | 'admin';

export function App() {
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [activeTab, setActiveTab] = useState<Tab>('setup');
  const [showAuthPanel, setShowAuthPanel] = useState<boolean>(false);
  const [authNotice, setAuthNotice] = useState<string>('');
  const [passportView, setPassportView] = useState<'my_passport' | 'scout_directory'>('scout_directory');

  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [teams, setTeams] = useState<TournamentTeam[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string>('');
  const [selectedTeamId, setSelectedTeamId] = useState<string>('');
  const [selectedMatchId, setSelectedMatchId] = useState<string>('');

  useEffect(() => {
    return onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
  }, []);

  useEffect(() => {
    const unsubTournaments = onSnapshot(collection(db, 'tournaments'), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Tournament));
      setTournaments(list);
      setSelectedTournamentId((prev) =>
        list.length === 0 ? '' : list.some((t) => t.id === prev) ? prev : list[0].id
      );
    });

    const unsubTeams = onSnapshot(collection(db, 'tournament_teams'), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as TournamentTeam));
      setTeams(list);
    });

    const unsubMatches = onSnapshot(collection(db, 'matches'), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Match));
      setMatches(list);
    });

    return () => {
      unsubTournaments();
      unsubTeams();
      unsubMatches();
    };
  }, []);

  const handleGoogleAuth = async () => {
    setAuthNotice('');
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
      setAuthNotice('Signed in with Google.');
      setShowAuthPanel(false);
    } catch (e: any) {
      setAuthNotice(e.message || 'Google sign-in error.');
    }
  };

  const handleQuickSignIn = async () => {
    setAuthNotice('');
    try {
      await signInAnonymously(auth);
      setShowAuthPanel(false);
    } catch (e: any) {
      setAuthNotice(e.message || 'Guest sign-in error.');
    }
  };

  const isPrimaryAdmin = user?.uid === PRIMARY_ADMIN_UID;
  const activeTournament = tournaments.find((t) => t.id === selectedTournamentId) || tournaments[0];
  const tournamentTeams = activeTournament
    ? teams.filter((tm) => tm.tournament_id === activeTournament.id)
    : teams;
  const activeTeam =
    tournamentTeams.find((tm) => tm.id === selectedTeamId) || tournamentTeams[0];
  const tournamentMatches = activeTournament
    ? matches.filter((m) => m.tournament_id === activeTournament.id)
    : matches;
  const activeMatch =
    tournamentMatches.find((m) => m.id === selectedMatchId) || tournamentMatches[0];
  const homeTeam =
    tournamentTeams.find((tm) => tm.id === activeMatch?.home_team_id) || tournamentTeams[0];
  const awayTeam =
    tournamentTeams.find((tm) => tm.id === activeMatch?.away_team_id) ||
    tournamentTeams.find((tm) => tm.id !== homeTeam?.id);

  const teamLabel = (id: string) =>
    tournamentTeams.find((tm) => tm.id === id)?.team_name ||
    teams.find((tm) => tm.id === id)?.team_name ||
    id;

  const navTabs = [
    { id: 'setup' as const, label: 'Tournaments', icon: Trophy },
    { id: 'roster' as const, label: 'Teams', icon: Users },
    { id: 'teamsheet' as const, label: 'Match day', icon: ClipboardList },
    { id: 'validate' as const, label: 'Verify', icon: CheckCircle2 },
    { id: 'passport' as const, label: 'Passport', icon: UserCheck },
    ...(isPrimaryAdmin ? [{ id: 'admin' as const, label: 'Admin', icon: Shield }] : []),
  ];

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
            {user && (
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] text-gray-500">Your UID</p>
                  <p className="text-xs font-mono text-gray-900 truncate">{user.uid}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(user.uid);
                    setAuthNotice('Copied UID.');
                  }}
                  className="text-xs font-semibold bg-gray-900 text-white px-2.5 py-1.5 rounded-lg shrink-0"
                >
                  Copy UID
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={handleGoogleAuth}
              className="w-full border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 font-semibold py-2.5 rounded-xl text-xs"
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

        {tournaments.length > 0 && activeTab !== 'passport' && activeTab !== 'admin' && (
          <div className="max-w-md mx-auto bg-white rounded-2xl border border-gray-200/80 p-3 shadow-xs space-y-2">
            <label className="block text-[11px] font-semibold text-gray-500">
              Active tournament ({tournaments.length})
            </label>
            <select
              value={activeTournament?.id || ''}
              onChange={(e) => {
                setSelectedTournamentId(e.target.value);
                setSelectedTeamId('');
                setSelectedMatchId('');
              }}
              className="w-full border border-gray-300 rounded-xl px-3 py-2 text-xs font-semibold text-gray-900 bg-white"
            >
              {tournaments.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} • {t.location}
                </option>
              ))}
            </select>

            {(activeTab === 'teamsheet' || activeTab === 'validate') && tournamentMatches.length > 0 && (
              <div className="pt-1">
                <label className="block text-[11px] font-semibold text-gray-500 mb-1">
                  Select fixture ({tournamentMatches.length})
                </label>
                <select
                  value={activeMatch?.id || ''}
                  onChange={(e) => setSelectedMatchId(e.target.value)}
                  className="w-full border border-gray-300 rounded-xl px-3 py-2 text-xs text-gray-900 bg-white"
                >
                  {tournamentMatches.map((m) => (
                    <option key={m.id} value={m.id}>
                      {teamLabel(m.home_team_id)} {m.home_score}–{m.away_score} {teamLabel(m.away_team_id)} ({m.status})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {activeTab === 'roster' && tournamentTeams.length > 1 && (
              <div className="pt-1">
                <label className="block text-[11px] font-semibold text-gray-500 mb-1">
                  Select tournament team ({tournamentTeams.length})
                </label>
                <select
                  value={activeTeam?.id || ''}
                  onChange={(e) => setSelectedTeamId(e.target.value)}
                  className="w-full border border-gray-300 rounded-xl px-3 py-2 text-xs text-gray-900 bg-white"
                >
                  {tournamentTeams.map((tm) => (
                    <option key={tm.id} value={tm.id}>
                      {tm.team_name} ({tm.roster?.length || 0} players)
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {activeTab === 'setup' && (
          <div className="max-w-md mx-auto space-y-4">
            {activeTournament && (
              <>
                <TournamentTeamMatcher
                  tournament={activeTournament}
                  existingTournamentTeams={tournamentTeams}
                />
                <TournamentStandings
                  tournament={activeTournament}
                  teams={tournamentTeams}
                  matches={tournamentMatches}
                />
                <FixtureScheduler
                  tournament={activeTournament}
                  teams={tournamentTeams}
                  onCreated={(matchId) => setSelectedMatchId(matchId)}
                />
              </>
            )}
            <TournamentSetup />
          </div>
        )}

        {activeTab === 'roster' && (
          <div className="max-w-md mx-auto space-y-4">
            <TeamDirectoryRegister />
            {activeTournament && activeTeam && (
              <TeamRosterForm tournament={activeTournament} team={activeTeam} />
            )}
          </div>
        )}

        {activeTab === 'teamsheet' &&
          (activeTournament && activeMatch && homeTeam && awayTeam ? (
            <MatchTeamsheet
              tournament={activeTournament}
              match={activeMatch}
              homeTeam={homeTeam}
              awayTeam={awayTeam}
            />
          ) : (
            <div className="max-w-md mx-auto bg-white rounded-2xl border border-gray-200 p-4 text-xs text-gray-600">
              No live match in Firestore yet. Create a tournament, add teams, and schedule a fixture first.
            </div>
          ))}

        {activeTab === 'validate' &&
          (activeTournament && activeMatch && homeTeam && awayTeam ? (
            <FanValidationCard
              tournament={activeTournament}
              match={activeMatch}
              homeTeamName={homeTeam.team_name}
              awayTeamName={awayTeam.team_name}
            />
          ) : (
            <div className="max-w-md mx-auto bg-white rounded-2xl border border-gray-200 p-4 text-xs text-gray-600">
              No match available for verification yet.
            </div>
          ))}

        {activeTab === 'passport' && (
          <div className="max-w-md mx-auto space-y-3">
            <div className="grid grid-cols-2 gap-1.5 bg-white p-1 rounded-xl border border-gray-200/80 shadow-xs">
              <button
                type="button"
                onClick={() => setPassportView('scout_directory')}
                className={`py-2 rounded-lg text-xs font-semibold ${
                  passportView === 'scout_directory'
                    ? 'bg-[#0F9D58] text-white'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                Scout directory
              </button>
              <button
                type="button"
                onClick={() => setPassportView('my_passport')}
                className={`py-2 rounded-lg text-xs font-semibold ${
                  passportView === 'my_passport'
                    ? 'bg-[#0F9D58] text-white'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                My passport
              </button>
            </div>
            {passportView === 'scout_directory' ? <ScoutDirectory /> : <PlayerPassportForm />}
          </div>
        )}

        {activeTab === 'admin' && isPrimaryAdmin && (
          <AdminConsole tournaments={tournaments} teams={teams} matches={matches} />
        )}
      </main>

      <nav
        className={`fixed bottom-0 inset-x-0 z-20 bg-white border-t border-gray-200 grid ${
          isPrimaryAdmin ? 'grid-cols-6' : 'grid-cols-5'
        } text-[10px] font-medium`}
      >
        {navTabs.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex flex-col items-center py-2.5 gap-1 ${
                active ? 'text-[#0F9D58] font-semibold' : 'text-gray-500'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default App;
