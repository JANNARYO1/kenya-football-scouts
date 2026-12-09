import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signInAnonymously, type User } from 'firebase/auth';
import { doc, getDoc, collection, getDocs } from 'firebase/firestore';
import { Home, Users, ClipboardList, CheckSquare, IdCard, LogIn, Shield } from 'lucide-react';
import { auth, db } from './lib/firebase';
import { LandingView } from './components/LandingView';
import { AboutModal } from './components/AboutModal';
import { CreateTournamentModal } from './components/CreateTournamentModal';
import { TeamRosterForm } from './components/TeamRosterForm';
import { MatchTeamsheet } from './components/MatchTeamsheet';
import { FanValidationCard } from './components/FanValidationCard';
import { PassportsView } from './components/PassportsView';
import { PassportOnboardingModal } from './components/PassportOnboardingModal';
import type { Tournament, TournamentTeam, Match, UserPassport } from '../../shared/types';
import { getTournamentSubscription, setTournamentNotifications } from './lib/tournamentNotifications';

type Tab = 'home' | 'roster' | 'teamsheet' | 'validate' | 'passports';

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [myPassport, setMyPassport] = useState<UserPassport | null>(null);

  const [showCreatePassport, setShowCreatePassport] = useState(false);
  const [showCreateTournament, setShowCreateTournament] = useState(false);
  const [showAbout, setShowAbout] = useState(false);

  const [selectedTournament, setSelectedTournament] = useState<Tournament | null>(null);
  const [installPromptEvent, setInstallPromptEvent] = useState<any>(null);
  const [teams, setTeams] = useState<TournamentTeam[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPromptEvent(e);
    };
    const onInstalled = () => setInstallPromptEvent(null);
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!installPromptEvent) return;
    installPromptEvent.prompt();
    await installPromptEvent.userChoice;
    setInstallPromptEvent(null);
  };

  const [alertsEnabled, setAlertsEnabled] = useState(false);
  const [togglingAlerts, setTogglingAlerts] = useState(false);
  const [liveAlert, setLiveAlert] = useState<string | null>(null);
  const activeTournamentId = selectedTournament?.id ?? null;
  const activeUserId = (typeof currentUser !== "undefined" && currentUser?.uid) || (typeof user !== "undefined" && (user?.uid || user?.id)) || null;

  useEffect(() => {
    if (!activeUserId || !activeTournamentId || typeof db === "undefined") {
      setAlertsEnabled(false);
      return;
    }
    let cancelled = false;
    getTournamentSubscription(db, activeUserId, activeTournamentId).then((isOn) => {
      if (!cancelled) setAlertsEnabled(isOn);
    });
    return () => { cancelled = true; };
  }, [activeUserId, activeTournamentId]);

  useEffect(() => {
    if (!alertsEnabled || !activeTournamentId || typeof db === "undefined") return;
    const q = query(collection(db, "tournament_updates"), where("tournamentId", "==", activeTournamentId));
    let initialLoad = true;
    const unsub = onSnapshot(q, (snap) => {
      if (initialLoad) { initialLoad = false; return; }
      snap.docChanges().forEach((change) => {
        if (change.type === "added" || change.type === "modified") {
          const msg = change.doc.data()?.message || change.doc.data()?.title || "Real-time tournament update received";
          setLiveAlert(msg);
          if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted" && document.hidden) {
            new Notification("KFS Tournament Update", { body: msg });
          }
        }
      });
    });
    return () => unsub();
  }, [alertsEnabled, activeTournamentId]);

  const handleToggleTournamentAlerts = async () => {
    if (!activeUserId || !activeTournamentId || togglingAlerts || typeof db === "undefined") return;
    setTogglingAlerts(true);
    try {
      const res = await setTournamentNotifications({
        db,
        app: typeof app !== "undefined" ? app : undefined,
        userId: activeUserId,
        tournamentId: activeTournamentId,
        enabled: !alertsEnabled,
      });
      setAlertsEnabled(res.enabled);
      if (res.permissionDenied) {
        setLiveAlert("Browser notifications are blocked in site settings.");
      }
    } finally {
      setTogglingAlerts(false);
    }
  };

  useEffect(() => {
    if (!window.history.state || !('kfsRoot' in window.history.state)) {
      window.history.replaceState({ kfsRoot: true, tournamentId: null }, '');
    }
  }, []);

  const deselectTournamentView = () => {
    setSelectedTournament(null);
    setActiveTab((prev) =>
      prev === 'roster' || prev === 'teamsheet' || prev === 'validate' ? 'home' : prev
    );
  };

  const handleSelectTournament = (tournament: Tournament | null) => {
    if (tournament) {
      setSelectedTournament(tournament);
      window.history.pushState({ kfsRoot: true, tournamentId: tournament.id }, '');
    } else {
      deselectTournamentView();
      if (window.history.state?.tournamentId) {
        window.history.back();
      }
    }
  };

  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const nextTournamentId = event.state?.tournamentId ?? null;
      if (!nextTournamentId) {
        deselectTournamentView();
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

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
    { id: 'passports', label: 'Passports', icon: IdCard },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-rose-50 via-white to-emerald-950/20 text-slate-900 pb-24" style={{ backgroundImage: "linear-gradient(180deg, rgba(255, 241, 242, 0.92) 0%, rgba(255, 255, 255, 0.88) 48%, rgba(6, 78, 59, 0.22) 100%)" }}>
      <header className="sticky top-0 z-20 bg-emerald-950/25 backdrop-blur-md px-4 py-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          className="flex items-center gap-2 text-left min-w-0"
        >
          <div className="w-9 h-9 rounded-xl bg-emerald-600/35 backdrop-blur-sm flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5 text-black" />
          </div>
          <div className="truncate">
            <h1 className="text-base font-extrabold uppercase tracking-wider text-white leading-none">
              KFS <span className="text-emerald-400">SCOUTS</span>
            </h1>
            <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-200/80 mt-0.5 truncate">
              Scouting Platform
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowAbout(true)}
            aria-label="About"
            className="w-8 h-8 inline-flex items-center justify-center text-sm font-extrabold text-emerald-400 hover:text-white bg-black/60 hover:bg-emerald-950/80 rounded-full"
          >
            ?
          </button>

          {user ? (
            <button
              type="button"
              onClick={() => !myPassport && setShowCreatePassport(true)}
              className="text-[11px] font-mono font-bold text-emerald-400 bg-black/60 px-2.5 py-1.5 rounded-lg"
            >
              ID:{user.uid.slice(0, 6)}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => signInAnonymously(auth)}
              className="flex items-center gap-1 bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-extrabold uppercase tracking-wider px-3 py-1.5 rounded-xl"
            >
              <LogIn className="w-3.5 h-3.5" /> Sign In
            </button>
          )}
        </div>
      </header>

      <main className="p-4">
      {installPromptEvent && (
        <div className="px-4 pt-2 flex justify-end">
          <button
            type="button"
            onClick={handleInstallApp}
            aria-label="Download"
            title="Download"
            className="px-3 py-1.5 rounded-full text-xs font-medium bg-white/85 text-slate-900 backdrop-blur-sm border border-emerald-900/15 inline-flex items-center gap-1.5 shadow-sm"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5">
              <path d="M10.75 2.75a.75.75 0 0 0-1.5 0v8.614L6.295 8.235a.75.75 0 1 0-1.09 1.03l4.25 4.5a.75.75 0 0 0 1.09 0l4.25-4.5a.75.75 0 0 0-1.09-1.03l-2.955 3.129V2.75Z" />
              <path d="M3.5 12.75a.75.75 0 0 0-1.5 0v2.5A2.75 2.75 0 0 0 4.75 18h10.5A2.75 2.75 0 0 0 18 15.25v-2.5a.75.75 0 0 0-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5Z" />
            </svg>
            <span>Download</span>
          </button>
        </div>
      )}


      {selectedTournament && (
        <div className="px-4 py-2 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium opacity-80 truncate">{selectedTournament.name}</span>
            <button
  type="button"
  onClick={handleToggleTournamentAlerts}
  disabled={togglingAlerts || !activeUserId}
  aria-label={alertsEnabled ? "Notifications on" : "Notifications off"}
  title={alertsEnabled ? "Notifications on" : "Notifications off"}
  className={`w-9 h-9 rounded-full flex items-center justify-center text-base backdrop-blur-sm transition ${alertsEnabled ? "bg-emerald-700/85 text-white ring-2 ring-emerald-300/70" : "bg-white/75 text-slate-800 opacity-75"}`}
>
  🔔
</button>
          </div>
          {liveAlert && (
            <div className="px-3 py-2 rounded-xl bg-emerald-950/85 text-white text-xs flex items-center justify-between gap-2 backdrop-blur-md">
              <span>{liveAlert}</span>
              <button type="button" onClick={() => setLiveAlert(null)} className="text-emerald-200 underline">Dismiss</button>
            </div>
          )}
        </div>
      )}

        {activeTab === 'home' && (
          <LandingView
            uid={user?.uid || null}
            myPassport={myPassport}
            selectedTournament={selectedTournament}
            onSelectTournament={handleSelectTournament}
            onOpenCreateTournament={() => setShowCreateTournament(true)}
            onSignIn={() => signInAnonymously(auth)}
          />
        )}

        {activeTab === 'roster' && selectedTournament && (
          myManagedTeam ? (
            <TeamRosterForm tournament={selectedTournament} team={myManagedTeam} />
          ) : (
            <p className="text-center text-xs text-white/80 py-10">
              No team assigned to your account in {selectedTournament.name}.
            </p>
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
            <p className="text-center text-xs text-white/80 py-10">
              No scheduled match found for {selectedTournament.name}.
            </p>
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
            <p className="text-center text-xs text-white/80 py-10">
              No match report pending verification in {selectedTournament.name}.
            </p>
          )
        )}

        {activeTab === 'passports' && (
          <PassportsView
            uid={user?.uid || null}
            myPassport={myPassport}
            onOpenCreateModal={() => setShowCreatePassport(true)}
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
            onCreated={(created) => handleSelectTournament(created)}
          />
        </>
      )}

      <nav
        style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}
        className="fixed bottom-0 inset-x-0 z-20 bg-black/80 backdrop-blur-md grid text-[10px] font-bold"
      >
        {navItems.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`relative flex flex-col items-center py-2.5 gap-1 transition ${
                active ? 'text-emerald-400' : 'text-white/75 hover:text-white'
              }`}
            >
              {active && <span className="absolute top-0 inset-x-2 h-0.5 bg-emerald-400 rounded-full" />}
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
