import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signInAnonymously, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { Trophy, Users, ClipboardList, CheckSquare, IdCard, LogIn, Shield } from 'lucide-react';
import { auth, db } from './lib/firebase';
import { TournamentSetup } from './components/TournamentSetup';
import { TeamRosterForm } from './components/TeamRosterForm';
import { MatchTeamsheet } from './components/MatchTeamsheet';
import { FanValidationCard } from './components/FanValidationCard';
import { PassportsView } from './components/PassportsView';
import { PassportOnboardingModal } from './components/PassportOnboardingModal';
import type { Tournament, TournamentTeam, Match, UserPassport } from '../../shared/types';

type Tab = 'setup' | 'roster' | 'teamsheet' | 'validate' | 'passports';

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>('passports');
  const [myPassport, setMyPassport] = useState<UserPassport | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [homeTeam, setHomeTeam] = useState<TournamentTeam | null>(null);
  const [awayTeam, setAwayTeam] = useState<TournamentTeam | null>(null);
  const [match, setMatch] = useState<Match | null>(null);

  useEffect(() => {
    return onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        const snap = await getDoc(doc(db, 'passports', currentUser.uid));
        if (snap.exists()) {
          setMyPassport(snap.data() as UserPassport);
          setShowCreateModal(false);
        } else {
          setMyPassport(null);
          setShowCreateModal(true);
        }
      } else {
        setMyPassport(null);
        setShowCreateModal(false);
      }
    });
  }, []);

  return (
    <div className="min-h-screen bg-[#070B09] text-slate-100 pb-24">
      <header className="sticky top-0 z-20 bg-[#070B09]/95 backdrop-blur-md border-b border-slate-800/80 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-500 flex items-center justify-center">
            <Shield className="w-5 h-5 text-slate-950" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold uppercase tracking-wider text-white leading-none">
              KFS <span className="text-emerald-400">SCOUTS</span>
            </h1>
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mt-0.5">
              Scouting Platform
            </p>
          </div>
        </div>

        {user ? (
          <button
            type="button"
            onClick={() => !myPassport && setShowCreateModal(true)}
            className="text-[11px] font-mono font-bold text-emerald-400 bg-emerald-950/60 px-2.5 py-1 rounded-lg border border-emerald-500/40"
          >
            ID:{user.uid.slice(0, 6)}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => signInAnonymously(auth)}
            className="flex items-center gap-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold uppercase tracking-wider px-3.5 py-2 rounded-xl"
          >
            <LogIn className="w-3.5 h-3.5" /> Sign In
          </button>
        )}
      </header>

      <main className="p-4">
        {activeTab === 'setup' && <TournamentSetup />}
        {activeTab === 'roster' && tournament && homeTeam && (
          <TeamRosterForm tournament={tournament} team={homeTeam} />
        )}
        {activeTab === 'roster' && (!tournament || !homeTeam) && (
          <p className="text-center text-xs text-slate-400 py-10">No active tournament or team loaded.</p>
        )}

        {activeTab === 'teamsheet' && tournament && match && homeTeam && awayTeam && (
          <MatchTeamsheet
            tournament={tournament}
            match={match}
            homeTeam={homeTeam}
            awayTeam={awayTeam}
          />
        )}
        {activeTab === 'teamsheet' && (!tournament || !match || !homeTeam || !awayTeam) && (
          <p className="text-center text-xs text-slate-400 py-10">No active match loaded.</p>
        )}

        {activeTab === 'validate' && tournament && match && homeTeam && awayTeam && (
          <FanValidationCard
            tournament={tournament}
            match={match}
            homeTeamName={homeTeam.team_name}
            awayTeamName={awayTeam.team_name}
          />
        )}
        {activeTab === 'validate' && (!tournament || !match || !homeTeam || !awayTeam) && (
          <p className="text-center text-xs text-slate-400 py-10">No match available for verification.</p>
        )}

        {activeTab === 'passports' && (
          <PassportsView
            uid={user?.uid || null}
            myPassport={myPassport}
            onOpenCreateModal={() => setShowCreateModal(true)}
          />
        )}
      </main>

      {user && (
        <PassportOnboardingModal
          uid={user.uid}
          isOpen={showCreateModal}
          onClose={() => setShowCreateModal(false)}
          onCreated={(created) => {
            setMyPassport(created);
            setTournament(null);
            setHomeTeam(null);
            setAwayTeam(null);
            setMatch(null);
          }}
        />
      )}

      <nav className="fixed bottom-0 inset-x-0 z-20 bg-[#0A100D]/95 backdrop-blur-md border-t border-slate-800 grid grid-cols-5 text-[10px] font-bold">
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
              type="button"
              onClick={() => setActiveTab(id)}
              className={`relative flex flex-col items-center py-2.5 gap-1 transition ${
                active ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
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
