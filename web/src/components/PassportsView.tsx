import React, { useEffect, useState } from 'react';
import { Search, UserPlus, IdCard, Shield, Flag, User } from 'lucide-react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { UserPassport } from '../../../shared/types';

interface Props {
  uid: string | null;
  myPassport: UserPassport | null;
  onOpenCreateModal: () => void;
}

export const PassportsView: React.FC<Props> = ({ uid, myPassport, onOpenCreateModal }) => {
  const [query, setQuery] = useState('');
  const [allPassports, setAllPassports] = useState<UserPassport[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadPassports = async () => {
      try {
        const snap = await getDocs(collection(db, 'passports'));
        setAllPassports(snap.docs.map((d) => d.data() as UserPassport));
      } finally {
        setLoading(false);
      }
    };
    loadPassports();
  }, [myPassport]);

  const filtered = allPassports.filter((p) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      p.display_name.toLowerCase().includes(q) ||
      p.passport_code.toLowerCase().includes(q) ||
      p.role.toLowerCase().includes(q) ||
      (p.position && p.position.toLowerCase().includes(q)) ||
      p.county_ward.toLowerCase().includes(q)
    );
  });
  return (
    <div className="max-w-md mx-auto space-y-4">
      {uid && !myPassport && (
        <div className="bg-emerald-950/50 border border-emerald-500/40 rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">No Passport Linked</p>
            <p className="text-xs text-slate-300 mt-0.5">Create your Player, Referee, or Team profile.</p>
          </div>
          <button
            type="button"
            onClick={onOpenCreateModal}
            className="shrink-0 inline-flex items-center gap-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold uppercase px-3 py-2 rounded-xl"
          >
            <UserPlus className="w-3.5 h-3.5" /> Create
          </button>
        </div>
      )}

      {myPassport && (
        <div className="bg-gradient-to-r from-emerald-950/80 to-[#0E1512] border border-emerald-500/40 rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">
              My Verified {myPassport.role} Passport
            </span>
            <span className="text-[11px] font-mono font-bold text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded border border-emerald-500/30">
              {myPassport.passport_code}
            </span>
          </div>
          <h3 className="text-lg font-extrabold text-white">{myPassport.display_name}</h3>
          <p className="text-xs text-slate-400">
            {myPassport.county_ward}
            {myPassport.position ? ` • ${myPassport.position}` : ''}
            {myPassport.fkf_badge_level ? ` • ${myPassport.fkf_badge_level}` : ''}
            {myPassport.home_ground ? ` • Home: ${myPassport.home_ground}` : ''}
          </p>
        </div>
      )}

      <div className="bg-[#0E1512] border border-slate-800 rounded-2xl p-4 space-y-3.5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center shrink-0">
            <IdCard className="w-5 h-5 text-slate-950" />
          </div>
          <div>
            <h2 className="text-base font-extrabold uppercase tracking-wide text-white">Scouting Passports</h2>
            <p className="text-[11px] uppercase tracking-wider text-slate-400">Players, Referees & Squads</p>
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search name, passport ID, role, or position"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-white text-slate-900 placeholder:text-slate-400 rounded-full pl-10 pr-4 py-2.5 text-xs font-medium focus:outline-none"
          />
        </div>

        <div className="pt-2 border-t border-slate-800/80 space-y-2">
          {loading ? (
            <p className="text-center text-xs text-slate-400 py-6">Loading passports...</p>
          ) : filtered.length === 0 ? (
            <p className="text-center text-xs text-slate-400 py-6">No passports found matching "{query}".</p>
          ) : (
            filtered.map((p) => (
              <div key={p.uid} className="flex items-center justify-between bg-[#090D16] border border-slate-800 rounded-xl px-3 py-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center text-emerald-400 shrink-0">
                    {p.role === 'player' && <User className="w-4 h-4" />}
                    {p.role === 'referee' && <Flag className="w-4 h-4" />}
                    {p.role === 'team' && <Shield className="w-4 h-4" />}
                  </div>
                  <div className="truncate">
                    <p className="text-sm font-bold text-white truncate">{p.display_name}</p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {p.county_ward} {p.position ? `• ${p.position}` : ''}
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-slate-800 text-emerald-400 border border-slate-700 shrink-0">
                  {p.role}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
