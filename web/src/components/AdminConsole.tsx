import React, { useEffect, useState } from 'react';
import { ShieldAlert, CheckCircle2, Trash2 } from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  deleteDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import type { Tournament, TournamentTeam, Match } from '../../../shared/types';
import { syncOfficialMatchToPassports } from '../lib/syncPlayerStats';

export const PRIMARY_ADMIN_UID = 'H1jzT7tUXyWb8yvbtu3mUPNrnp2';

interface Props {
  tournaments: Tournament[];
  teams: TournamentTeam[];
  matches: Match[];
}

export const AdminConsole: React.FC<Props> = ({ tournaments, teams, matches }) => {
  const currentUid = auth.currentUser?.uid || '';
  const [isAdmin, setIsAdmin] = useState(currentUid === PRIMARY_ADMIN_UID);
  const [checkingRole, setCheckingRole] = useState(currentUid !== PRIMARY_ADMIN_UID);
  const [statusMsg, setStatusMsg] = useState('');
  const [busyId, setBusyId] = useState<string>('');

  useEffect(() => {
    let active = true;
    const checkAdmin = async () => {
      if (!currentUid) {
        if (active) {
          setIsAdmin(false);
          setCheckingRole(false);
        }
        return;
      }
      if (currentUid === PRIMARY_ADMIN_UID) {
        if (active) {
          setIsAdmin(true);
          setCheckingRole(false);
        }
        return;
      }
      try {
        const snap = await getDoc(doc(db, 'admins', currentUid));
        if (active) setIsAdmin(snap.exists() && snap.data()?.role === 'admin');
      } catch {
        if (active) setIsAdmin(false);
      } finally {
        if (active) setCheckingRole(false);
      }
    };
    checkAdmin();
    return () => {
      active = false;
    };
  }, [currentUid]);

  const handleValidateMatch = async (match: Match) => {
    setBusyId(match.id);
    setStatusMsg('');
    try {
      await updateDoc(doc(db, 'matches', match.id), {
        status: 'Official',
        verified_by_uid: currentUid,
      });
      const parentTournament =
        tournaments.find((t) => t.id === match.tournament_id) || tournaments[0];
      if (parentTournament) {
        await syncOfficialMatchToPassports(parentTournament, {
          ...match,
          status: 'Official',
          verified_by_uid: currentUid,
        });
      }
      setStatusMsg(`Validated match ${match.id} as Official.`);
    } catch (err: any) {
      setStatusMsg(`Validation failed: ${err.message}`);
    } finally {
      setBusyId('');
    }
  };

  const handleClearVotesAndResetMatch = async (match: Match) => {
    setBusyId(match.id);
    setStatusMsg('');
    try {
      const votesSnap = await getDocs(collection(db, 'matches', match.id, 'votes'));
      for (const v of votesSnap.docs) {
        await deleteDoc(v.ref);
      }
      await updateDoc(doc(db, 'matches', match.id), {
        confirm_count: 0,
        dispute_count: 0,
        status: 'Pending',
      });
      setStatusMsg(`Cleared votes and reset dispute status on match ${match.id}.`);
    } catch (err: any) {
      setStatusMsg(`Reset failed: ${err.message}`);
    } finally {
      setBusyId('');
    }
  };

  const handleDeleteDoc = async (
    colName: 'tournaments' | 'tournament_teams' | 'matches',
    id: string,
    label: string
  ) => {
    setBusyId(id);
    setStatusMsg('');
    try {
      await deleteDoc(doc(db, colName, id));
      setStatusMsg(`Cleared ${label}.`);
    } catch (err: any) {
      setStatusMsg(`Delete failed: ${err.message}`);
    } finally {
      setBusyId('');
    }
  };

  if (checkingRole) {
    return <div className="max-w-md mx-auto text-xs text-gray-500 p-4">Checking admin access...</div>;
  }

  if (!isAdmin) {
    return (
      <div className="max-w-md mx-auto bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-2">
        <div className="flex items-center gap-2 text-sm font-bold text-gray-900">
          <ShieldAlert className="w-4 h-4 text-amber-600" /> Admin access required
        </div>
        <p className="text-xs text-gray-600">
          This console is only available to the platform admin account.
        </p>
      </div>
    );
  }

  const teamName = (id: string) => teams.find((t) => t.id === id)?.team_name || id;

  return (
    <div className="max-w-md mx-auto space-y-4">
      <div className="px-1">
        <h2 className="text-xl font-bold text-gray-900">Admin data console</h2>
        <p className="text-xs text-gray-500 mt-0.5">Validate match records or clear invalid/test entries</p>
      </div>

      {statusMsg && (
        <p className="text-xs font-medium text-[#0F9D58] bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 rounded-xl">
          {statusMsg}
        </p>
      )}

      <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-3">
        <h3 className="text-sm font-semibold text-gray-900">Matches ({matches.length})</h3>
        {matches.length === 0 && <p className="text-xs text-gray-500">No matches in Firestore.</p>}
        <div className="divide-y divide-gray-100">
          {matches.map((m) => (
            <div key={m.id} className="py-2.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-gray-900">
                  {teamName(m.home_team_id)} {m.home_score} – {m.away_score} {teamName(m.away_team_id)}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 font-medium">
                  {m.status}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {m.status !== 'Official' && (
                  <button
                    type="button"
                    disabled={busyId === m.id}
                    onClick={() => handleValidateMatch(m)}
                    className="inline-flex items-center gap-1 bg-[#0F9D58] text-white px-2.5 py-1.5 rounded-lg text-xs font-semibold disabled:opacity-40"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Validate official
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId === m.id}
                  onClick={() => handleClearVotesAndResetMatch(m)}
                  className="border border-gray-300 text-gray-700 px-2.5 py-1.5 rounded-lg text-xs font-medium disabled:opacity-40"
                >
                  Clear votes
                </button>
                <button
                  type="button"
                  disabled={busyId === m.id}
                  onClick={() => handleDeleteDoc('matches', m.id, `match ${m.id}`)}
                  className="inline-flex items-center gap-1 border border-red-200 text-red-700 px-2.5 py-1.5 rounded-lg text-xs font-medium disabled:opacity-40"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-3">
        <h3 className="text-sm font-semibold text-gray-900">Tournaments ({tournaments.length})</h3>
        <div className="divide-y divide-gray-100">
          {tournaments.map((t) => (
            <div key={t.id} className="py-2 flex items-center justify-between text-xs">
              <span className="font-medium text-gray-900 truncate">{t.name}</span>
              <button
                type="button"
                disabled={busyId === t.id}
                onClick={() => handleDeleteDoc('tournaments', t.id, t.name)}
                className="text-red-600 font-medium shrink-0 ml-2"
              >
                Clear
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-3">
        <h3 className="text-sm font-semibold text-gray-900">Teams ({teams.length})</h3>
        <div className="divide-y divide-gray-100">
          {teams.map((tm) => (
            <div key={tm.id} className="py-2 flex items-center justify-between text-xs">
              <span className="font-medium text-gray-900 truncate">{tm.team_name}</span>
              <button
                type="button"
                disabled={busyId === tm.id}
                onClick={() => handleDeleteDoc('tournament_teams', tm.id, tm.team_name)}
                className="text-red-600 font-medium shrink-0 ml-2"
              >
                Clear
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
