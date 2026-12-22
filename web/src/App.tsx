
import React, { useEffect, useRef, useState } from 'react';import { onAuthStateChanged, type User, GoogleAuthProvider, signInWithPopup, signInWithRedirect } from "firebase/auth";
import { doc, getDoc, collection, getDocs } from 'firebase/firestore';
import {
  Home,
  Users,
  ClipboardList,
  CheckSquare,
  IdCard,
  LogIn,
  Info,
  ArrowRight,
} from 'lucide-react';
import { auth, db } from './lib/firebase';
import { LandingView } from './components/LandingView';
import { AboutModal } from './components/AboutModal';
import { CreateTournamentModal } from './components/CreateTournamentModal';
import { TeamRosterForm } from './components/TeamRosterForm';
import { MatchTeamsheet } from './components/MatchTeamsheet';
import { FanValidationCard } from './components/FanValidationCard';
import { PassportsView } from './components/PassportsView';
import { StandaloneTeamView } from './components/StandaloneTeamView';
import type { StandaloneTeam } from './components/TeamDirectoryRegister';
import { PassportOnboardingModal } from './components/PassportOnboardingModal';
import type { Tournament, TournamentTeam, Match, UserPassport } from '../../shared/types';

type Tab = 'home' | 'teams' | 'roster' | 'teamsheet' | 'validate' | 'passports';

const FLOW_STAGES: { id: Tab | 'setup'; label: string }[] = [
  { id: 'home', label: 'Registration' },
  { id: 'roster', label: 'Squads' },
  { id: 'teamsheet', label: 'Matchday' },
  { id: 'validate', label: 'Verify' },
  { id: 'passports', label: 'Passport' },
];

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>('home');
const isFirstTabRender = useRef(true);

useEffect(() => {
  if (isFirstTabRender.current) {
    window.history.replaceState(
      { kfsTab: activeTab },
      '',
      window.location.href
    );
    isFirstTabRender.current = false;
    return;
  }

  window.history.pushState(
    { kfsTab: activeTab },
    '',
    window.location.href
  );
}, [activeTab]);

useEffect(() => {
  const handlePopState = (event: PopStateEvent) => {
    if (event.state?.kfsTab) {
      setActiveTab(event.state.kfsTab as Tab);
    } else {
      setActiveTab('home');
    }
  };

  window.addEventListener('popstate', handlePopState);

  return () => {
    window.removeEventListener('popstate', handlePopState);
  };
}, []);
  const [myPassport, setMyPassport] = useState<UserPassport | null>(null);
  const [passportSearch, setPassportSearch] = useState('');

  const [showCreatePassport, setShowCreatePassport] = useState(false);
  const [showCreateTournament, setShowCreateTournament] = useState(false);
  const [showAbout, setShowAbout] = useState(false);

  const [selectedTournament, setSelectedTournament] = useState<Tournament | null>(null);
  const [selectedStandaloneTeam, setSelectedStandaloneTeam] = useState<StandaloneTeam | null>(null);
  const [teams, setTeams] = useState<TournamentTeam[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);

  useEffect(() => {
    return onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        const snap = await getDoc(doc(db, 'passports', currentUser.uid));
        if (snap.exists()) {
          setMyPassport(snap.data() as UserPassport);
          setShowCreatePassport(false);
        } else {
          setMyPassport(null);
          setShowCreatePassport(true);
        }
      } else {
        setMyPassport(null);
        setShowCreatePassport(false);
      }
    });
  }, []);

  useEffect(() => {
    const loadTournamentData = async () => {
      if (!selectedTournament) {
        setTeams([]);
        setMatches([]);
        return;
      }
      const teamsSnap = await getDocs(collection(db, 'tournaments', selectedTournament.id, 'teams'));
      setTeams(teamsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TournamentTeam, 'id'>) })));

      const matchesSnap = await getDocs(collection(db, 'tournaments', selectedTournament.id, 'matches'));
      setMatches(matchesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Match, 'id'>) })));
    };
    loadTournamentData();
  }, [selectedTournament]);

  const myManagedTeam =
    teams.find((t) => user && t.authorized_official_ids.includes(user.uid)) || teams[0] || null;
  const activeMatch = matches[0] || null;
  const matchHomeTeam = activeMatch ? teams.find((t) => t.id === activeMatch.home_team_id) || null : null;
  const matchAwayTeam = activeMatch ? teams.find((t) => t.id === activeMatch.away_team_id) || null : null;

  const navItems: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'home', label: 'Home', icon: Home },
    ...(selectedTournament
      ? [
          { id: 'roster' as const, label: 'Squads', icon: Users },
          { id: 'teamsheet' as const, label: 'Matchday', icon: ClipboardList },
          { id: 'validate' as const, label: 'Verify', icon: CheckSquare },
        ]
      : []),
    ...(selectedStandaloneTeam
      ? [{ id: 'teams' as const, label: 'Team', icon: Users }]
      : []),
    { id: 'passports', label: 'Passports', icon: IdCard },
  ];

  return (
    <div
      className="kfs-app min-h-screen text-slate-900 pb-24"
    >
      <header className="kfs-site-header sticky top-0 z-20 px-4 py-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          className="flex items-center gap-2.5 text-left min-w-0"
        >
          <img src="/kfs-logo.svg" alt="Kenya Football Scouts" className="kfs-brand-mark" />
          <div className="truncate">
            <h1 className="text-base font-extrabold tracking-tight text-slate-900 leading-none">KENYA FOOTBALL SCOUTS</h1>
            <p className="text-[11px] font-medium text-slate-600 mt-0.5 truncate">Grassroots football. Lasting records.</p>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowAbout(true)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 px-2.5 py-1.5 rounded-lg border border-slate-200"
          >
            <Info className="w-3.5 h-3.5 text-emerald-700" />
            About
          </button>

          {user ? (
            <button
              type="button"
              onClick={() => !myPassport && setShowCreatePassport(true)}
              className="text-xs font-mono font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-1.5 rounded-lg border border-emerald-200"
            >
              ID:{user.uid.slice(0, 6)}
            </button>
          ) : (
            <button
              type="button"
              onClick={async () => {
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (err: any) {
      if (err?.code === "auth/popup-blocked" || err?.code === "auth/operation-not-supported-in-this-environment") {
        try {
          await signInWithRedirect(auth, new GoogleAuthProvider());
          return;
        } catch (redirErr: any) {
          alert(redirErr?.message || "Google sign-in redirect failed");
          return;
        }
      }
      alert(err?.message || "Google sign-in failed");
    }
  }}
              className="inline-flex items-center gap-1 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold px-3 py-1.5 rounded-xl"
            >
              <LogIn className="w-3.5 h-3.5" /> Sign In
            </button>
          )}
        </div>
      </header>

      {selectedTournament && (
        <div className="max-w-lg mx-auto px-4 pt-3">
          <div className="bg-white/95 border border-emerald-900/10 rounded-xl px-3 py-2 flex items-center justify-between gap-2 overflow-x-auto text-[11px]">
            <div className="flex items-center gap-1.5 shrink-0">
              {FLOW_STAGES.map((stage, idx) => {
                const isCurrent = stage.id === activeTab;
                return (
                  <React.Fragment key={stage.label}>
                    <span
                      className={`px-2 py-0.5 rounded-md font-semibold ${
                        isCurrent
                          ? 'bg-emerald-700 text-white'
                          : 'bg-emerald-50/80 text-slate-700'
                      }`}
                    >
                      {stage.label}
                    </span>
                    {idx < FLOW_STAGES.length - 1 && (
                      <span className="text-slate-400 font-semibold">-&gt;</span>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <main className="kfs-main p-4">
        {activeTab === 'home' && (
          <LandingView
            uid={user?.uid || null}
            myPassport={myPassport}
            selectedTournament={selectedTournament}
            onSelectTournament={(t) => setSelectedTournament(t)}
            onOpenCreateTournament={() => setShowCreateTournament(true)}
            onOpenPlayerDirectory={(query) => {
              setSelectedStandaloneTeam(null);
              setPassportSearch(query);
              setActiveTab('passports');
            }}
            onOpenTeam={(team) => {
              setSelectedTournament(null);
              setSelectedStandaloneTeam(team);
              setActiveTab('teams');
            }}
            onSignIn={async () => {
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (err: any) {
      if (err?.code === "auth/popup-blocked" || err?.code === "auth/operation-not-supported-in-this-environment") {
        await signInWithRedirect(auth, new GoogleAuthProvider());
        return;
      }
      alert(err?.message || "Google sign-in failed");
    }
  }}
          />
        )}

        {activeTab === 'teams' && selectedStandaloneTeam && (
          <StandaloneTeamView
            team={selectedStandaloneTeam}
            uid={user?.uid || null}
            onBack={() => {
              setSelectedStandaloneTeam(null);
              setActiveTab('home');
            }}
          />
        )}

        {activeTab === 'roster' && selectedTournament && (
          myManagedTeam ? (
            <TeamRosterForm tournament={selectedTournament} team={myManagedTeam} />
          ) : (
            <div className="max-w-md mx-auto bg-white/95 border border-slate-200/80 rounded-2xl p-5 text-center space-y-3 shadow-xs">
              <p className="text-sm font-bold text-slate-900">No squad ready yet</p>
              <p className="text-xs text-slate-600">
                No team is assigned to your account in {selectedTournament.name}. Request to join on Home or open Passports to set up a team profile.
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('home')}
                  className="inline-flex items-center gap-1 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold px-3.5 py-2 rounded-xl"
                >
                  Back to Tournament <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('passports')}
                  className="inline-flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold px-3.5 py-2 rounded-xl border border-emerald-200"
                >
                  Open Passports
                </button>
              </div>
            </div>
          )
        )}

        {activeTab === 'teamsheet' && selectedTournament && (
          activeMatch && matchHomeTeam && matchAwayTeam ? (
            <MatchTeamsheet
              tournament={selectedTournament}
              match={activeMatch}
              homeTeam={matchHomeTeam}
              awayTeam={matchAwayTeam}
            />
          ) : (
            <div className="max-w-md mx-auto bg-white/95 border border-slate-200/80 rounded-2xl p-5 text-center space-y-3 shadow-xs">
              <p className="text-sm font-bold text-slate-900">No fixture scheduled yet</p>
              <p className="text-xs text-slate-600">
                No scheduled match is available for {selectedTournament.name}. Check squads first or return to tournaments.
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('roster')}
                  className="inline-flex items-center gap-1 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold px-3.5 py-2 rounded-xl"
                >
                  Go to Squads <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('home')}
                  className="inline-flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold px-3.5 py-2 rounded-xl border border-emerald-200"
                >
                  Tournament Home
                </button>
              </div>
            </div>
          )
        )}

        {activeTab === 'validate' && selectedTournament && (
          activeMatch && matchHomeTeam && matchAwayTeam ? (
            <FanValidationCard
              tournament={selectedTournament}
              match={activeMatch}
              homeTeamName={matchHomeTeam.team_name}
              awayTeamName={matchAwayTeam.team_name}
            />
          ) : (
            <div className="max-w-md mx-auto bg-white/95 border border-slate-200/80 rounded-2xl p-5 text-center space-y-3 shadow-xs">
              <p className="text-sm font-bold text-slate-900">Nothing to verify yet</p>
              <p className="text-xs text-slate-600">
                No match report is pending verification in {selectedTournament.name}. Open Matchday to record a match sheet first.
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('teamsheet')}
                  className="inline-flex items-center gap-1 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold px-3.5 py-2 rounded-xl"
                >
                  Open Matchday <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('passports')}
                  className="inline-flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold px-3.5 py-2 rounded-xl border border-emerald-200"
                >
                  View Passports
                </button>
              </div>
            </div>
          )
        )}

        {activeTab === 'passports' && (
          <PassportsView
            uid={user?.uid || null}
            myPassport={myPassport}
            onOpenCreateModal={() => setShowCreatePassport(true)}
            initialSearch={passportSearch}
          />
        )}
      </main>

      <AboutModal isOpen={showAbout} onClose={() => setShowAbout(false)} />

      {user && (
        <>
          <PassportOnboardingModal
            uid={user.uid}
            isOpen={showCreatePassport}
            onClose={() => setShowCreatePassport(false)}
            onCreated={(created) => setMyPassport(created)}
          />
          <CreateTournamentModal
            uid={user.uid}
            isOpen={showCreateTournament}
            onClose={() => setShowCreateTournament(false)}
            onCreated={(created) => setSelectedTournament(created)}
          />
        </>
      )}

      <nav
        style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}
        className="kfs-bottom-nav fixed bottom-0 inset-x-0 z-20 grid text-[11px] font-semibold"
      >
        {navItems.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`relative flex flex-col items-center py-2.5 gap-1 transition ${
                active ? 'text-emerald-700' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {active && <span className="absolute top-0 inset-x-2 h-0.5 bg-emerald-700 rounded-full" />}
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
