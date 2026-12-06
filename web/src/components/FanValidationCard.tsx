import React, { useState } from 'react';
import { ThumbsUp, AlertTriangle, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { doc, updateDoc, increment, setDoc } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import type { Tournament, Match } from '../../../shared/types';

interface Props {
  tournament: Tournament;
  match: Match;
  homeTeamName: string;
  awayTeamName: string;
}

export const FanValidationCard: React.FC<Props> = ({ tournament, match, homeTeamName, awayTeamName }) => {
  const currentUid = auth.currentUser?.uid || '';
  const isTournamentOfficial = tournament.official_ids.includes(currentUid);
  const [voted, setVoted] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleFanVote = async (vote: 'confirm' | 'dispute') => {
    if (!currentUid || voted || match.status === 'Official') return;
    setBusy(true);
    try {
      await setDoc(doc(db, 'matches', match.id, 'votes', currentUid), {
        uid: currentUid,
        vote,
        created_at: new Date().toISOString(),
      });
      await updateDoc(
        doc(db, 'matches', match.id),
        vote === 'confirm'
          ? { confirm_count: increment(1) }
          : { dispute_count: increment(1), status: 'Disputed' }
      );
      setVoted(true);
    } finally {
      setBusy(false);
    }
  };

  const handleOfficialVerify = async () => {
    if (!isTournamentOfficial) return;
    setBusy(true);
    try {
      await updateDoc(doc(db, 'matches', match.id), {
        status: 'Official',
        verified_by_uid: currentUid,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto bg-[#111827] border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
      <div className="px-4 py-3 bg-[#090D16] border-b border-slate-800 flex items-center justify-between">
        <span className="text-[11px] font-extrabold uppercase tracking-widest text-slate-400">
          Crowd & Official Verification
        </span>
        {match.status === 'Official' && (
          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2.5 py-0.5 rounded-full">
            <CheckCircle2 className="w-3 h-3" /> Official
          </span>
        )}
        {match.status === 'Disputed' && (
          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase bg-rose-500/20 text-rose-300 border border-rose-500/40 px-2.5 py-0.5 rounded-full animate-pulse">
            <AlertTriangle className="w-3 h-3" /> Disputed
          </span>
        )}
        {match.status === 'Pending' && (
          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2.5 py-0.5 rounded-full">
            Pending Review
          </span>
        )}
      </div>

      <div className="p-4 space-y-4">
        <div className="flex items-center justify-between bg-[#090D16] px-4 py-4 rounded-xl border border-slate-800">
          <span className="font-bold text-sm text-white truncate max-w-[35%]">{homeTeamName}</span>
          <div className="px-3 py-1 rounded-lg bg-[#111827] border border-slate-700 font-display text-3xl font-extrabold text-emerald-400 tabular-nums">
            {match.home_score} - {match.away_score}
          </div>
          <span className="font-bold text-sm text-white truncate max-w-[35%] text-right">{awayTeamName}</span>
        </div>

        {match.status !== 'Official' && (
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busy || voted || !currentUid}
              onClick={() => handleFanVote('confirm')}
              className="flex items-center justify-center gap-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 py-2.5 rounded-xl text-xs font-extrabold uppercase disabled:opacity-40"
            >
              <ThumbsUp className="w-3.5 h-3.5" /> Confirm ({match.confirm_count || 0})
            </button>
            <button
              type="button"
              disabled={busy || voted || !currentUid}
              onClick={() => handleFanVote('dispute')}
              className="flex items-center justify-center gap-1.5 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/40 text-rose-300 py-2.5 rounded-xl text-xs font-extrabold uppercase disabled:opacity-40"
            >
              <AlertTriangle className="w-3.5 h-3.5" /> Dispute ({match.dispute_count || 0})
            </button>
          </div>
        )}

        {isTournamentOfficial && match.status !== 'Official' && (
          <button
            type="button"
            disabled={busy}
            onClick={handleOfficialVerify}
            className="w-full flex items-center justify-center gap-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 py-3 rounded-xl text-xs font-extrabold uppercase tracking-wider shadow-lg shadow-emerald-500/20"
          >
            <ShieldCheck className="w-4 h-4" /> Override & Certify Official
          </button>
        )}
      </div>
    </div>
  );
};
