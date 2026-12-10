import React, { useEffect, useState } from 'react';
import { Search, Trophy, Plus, CheckCircle2, Send, Users } from 'lucide-react';
import { collection, getDocs, addDoc, doc, updateDoc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { Tournament, UserPassport, TournamentJoinRequest } from '../../../shared/types';

interface Props {
  uid: string | null;
  myPassport: UserPassport | null;
  selectedTournament: Tournament | null;
  onSelectTournament: (tournament: Tournament | null) => void;
  onOpenCreateTournament: () => void;
  onSignIn: () => void;
}

export const LandingView: React.FC<Props> = ({
  uid,
  myPassport,
  selectedTournament,
  onSelectTournament,
  onOpenCreateTournament,
  onSignIn,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [loading, setLoading] = useState(true);
  const [joinRequests, setJoinRequests] = useState<TournamentJoinRequest[]>([]);
  const [requestStatus, setRequestStatus] = useState('');

  const loadTournaments = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, 'tournaments'));
      setTournaments(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Tournament, 'id'>) })));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTournaments();
  }, [selectedTournament]);

  useEffect(() => {
    const loadRequests = async () => {
      if (!selectedTournament) {
        setJoinRequests([]);
        return;
      }
      const snap = await getDocs(collection(db, 'tournaments', selectedTournament.id, 'join_requests'));
      setJoinRequests(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TournamentJoinRequest, 'id'>) })));
    };
    loadRequests();
  }, [selectedTournament]);

  const filtered = tournaments.filter((t) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return t.name.toLowerCase().includes(q) || t.location.toLowerCase().includes(q);
  });

  const handleRequestToJoin = async (tournament: Tournament) => {
    if (!uid) {
      onSignIn();
      return;
    }
    if (!myPassport || myPassport.role !== 'team') {
      setRequestStatus('Create a Team passport under Passports before requesting to join.');
      return;
    }
    try {
      await addDoc(collection(db, 'tournaments', tournament.id, 'join_requests'), {
        tournament_id: tournament.id,
        team_passport_uid: myPassport.uid,
        team_name: myPassport.display_name,
        requested_by_uid: uid,
        contact_official_name: myPassport.contact_official_name || myPassport.display_name,
        status: 'Pending',
        created_at: new Date().toISOString(),
      });
      setRequestStatus(`Join request sent to ${tournament.name}.`);
    } catch (err: any) {
      setRequestStatus(`Could not send request: ${err.message}`);
    }
  };

  const handleApproveRequest = async (req: TournamentJoinRequest) => {
    if (!selectedTournament || !req.id) return;
    const teamId = `${selectedTournament.id}_${req.team_passport_uid}`;
    await setDoc(doc(db, 'tournaments', selectedTournament.id, 'teams', teamId), {
      id: teamId,
      tournament_id: selectedTournament.id,
      team_name: req.team_name,
      is_registered_club: false,
      authorized_official_ids: [req.requested_by_uid],
      staff: [],
      roster: [],
    });
    await updateDoc(doc(db, 'tournaments', selectedTournament.id, 'join_requests', req.id), {
      status: 'Approved',
    });
    setJoinRequests((prev) => prev.map((r) => (r.id === req.id ? { ...r, status: 'Approved' } : r)));
  };

  const isOrganizer = Boolean(uid && selectedTournament?.official_ids.includes(uid));


  return (
    <div className="max-w-md mx-auto space-y-4 pb-6 text-slate-900">
      <div className="bg-white/90 backdrop-blur-sm border border-emerald-900/10 rounded-2xl p-4 shadow-xs space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search local tournament..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white text-slate-900 placeholder:text-slate-400 border border-slate-200 rounded-xl pl-10 pr-3.5 py-2 text-sm focus:outline-none focus:border-emerald-600"
          />
        </div>

        <button
          type="button"
          onClick={() => (uid ? onOpenCreateTournament() : onSignIn())}
          className="w-full flex items-center justify-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold py-2.5 px-4 rounded-xl text-sm transition"
        >
          <Plus className="w-4 h-4" />
          Create Tournament
        </button>
      </div>

      <div className="bg-white/90 backdrop-blur-sm border border-emerald-900/10 rounded-2xl p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-800">
            Local Tournaments
          </h2>
          {selectedTournament && (
            <button
              type="button"
              onClick={() => onSelectTournament(null)}
              className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
            >
              Deselect
            </button>
          )}
        </div>

        {loading ? (
          <p className="text-center text-xs text-slate-500 py-6">Loading tournaments...</p>
        ) : filtered.length === 0 ? (
          <p className="text-center text-xs text-slate-500 py-6">
            No tournaments found{searchQuery ? ` matching "${searchQuery}"` : ''}.
          </p>
        ) : (
          filtered.map((t) => {
            const isSelected = selectedTournament?.id === t.id;
            return (
              <div
                key={t.id}
                className={`rounded-xl overflow-hidden border transition ${
                  isSelected
                    ? 'border-emerald-600 bg-emerald-50/70'
                    : 'border-slate-200/80 bg-white'
                }`}
              >
                <div
                  className="h-24 w-full bg-cover bg-center relative"
                  style={{
                    backgroundImage:
                      "linear-gradient(180deg, rgba(15, 23, 42, 0.12) 0%, rgba(15, 23, 42, 0.45) 100%), url('/images/bg.jpg')",
                  }}
                >
                  <span className="absolute bottom-2 left-3 text-xs font-semibold text-white drop-shadow-xs">
                    {t.location} • {t.max_teams} Teams
                  </span>
                </div>

                <div className="p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                        <Trophy className="w-4 h-4 text-emerald-700 shrink-0" />
                        {t.name}
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {t.status.replace('_', ' ')}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectTournament(isSelected ? null : t)}
                      className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        isSelected
                          ? 'bg-emerald-700 text-white'
                          : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      }`}
                    >
                      {isSelected ? 'Selected' : 'Open'}
                    </button>
                  </div>

                  {t.status === 'Registration_Open' && (
                    <button
                      type="button"
                      onClick={() => handleRequestToJoin(t)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 pt-1"
                    >
                      <Send className="w-3.5 h-3.5" /> Request to Join Tournament
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}

        {requestStatus && (
          <p className="text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
            {requestStatus}
          </p>
        )}
      </div>

      {isOrganizer && joinRequests.some((r) => r.status === 'Pending') && (
        <div className="bg-white/95 backdrop-blur-sm border border-emerald-900/10 rounded-2xl p-4 shadow-xs space-y-2.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" /> Team Join Requests
          </h4>
          {joinRequests
            .filter((r) => r.status === 'Pending')
            .map((req) => (
              <div
                key={req.id}
                className="flex items-center justify-between bg-slate-50 border border-slate-200/70 rounded-xl px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-slate-900">{req.team_name}</p>
                  <p className="text-[11px] text-slate-600">
                    Official: {req.contact_official_name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleApproveRequest(req)}
                  className="inline-flex items-center gap-1 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold px-2.5 py-1 rounded-lg"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                </button>
              </div>
            ))}
        </div>
      )}
    </div>
  );
};
