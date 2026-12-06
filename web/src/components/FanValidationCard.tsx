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
      await updateDoc(doc(db, 'matches', match.id), vote === 'confirm'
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
    <div className="max-w-lg mx-auto p-4 bg-white rounded-xl shadow border space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-500 uppercase">Match Result Verification</span>
        {match.status === 'Official' && (
          <span className="inline-flex items-center gap-1 text-xs font-bold bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full">
            <CheckCircle2 className="w-3.5 h-3.5" /> Official
          </span>
        )}
        {match.status === 'Disputed' && (
          <span className="inline-flex items-center gap-1 text-xs font-bold bg-red-100 text-red-700 px-2.5 py-1 rounded-full">
            <AlertTriangle className="w-3.5 h-3.5" /> Disputed
          </span>
        )}
        {match.status === 'Pending' && (
          <span className="inline-flex items-center gap-1 text-xs font-bold bg-amber-100 text-amber-800 px-2.5 py-1 rounded-full">
            Pending Review
          </span>
        )}
      </div>

      <div className="flex items-center justify-between bg-slate-50 px-4 py-3 rounded-lg border">
        <span className="font-bold text-sm text-slate-800">{homeTeamName}</span>
        <span className="text-lg font-extrabold text-slate-900">{match.home_score} - {match.away_score}</span>
        <span className="font-bold text-sm text-slate-800">{awayTeamName}</span>
      </div>

      {match.status !== 'Official' && (
        <div className="flex items-center gap-2">
          <button type="button" disabled={busy || voted || !currentUid} onClick={() => handleFanVote('confirm')} className="flex-1 flex items-center justify-center gap-1.5 border border-emerald-600 text-emerald-700 py-2 rounded-lg text-xs font-semibold disabled:opacity-50">
            <ThumbsUp className="w-3.5 h-3.5" /> Confirm ({match.confirm_count || 0})
          </button>
          <button type="button" disabled={busy || voted || !currentUid} onClick={() => handleFanVote('dispute')} className="flex-1 flex items-center justify-center gap-1.5 border border-red-600 text-red-700 py-2 rounded-lg text-xs font-semibold disabled:opacity-50">
            <AlertTriangle className="w-3.5 h-3.5" /> Dispute ({match.dispute_count || 0})
          </button>
        </div>
      )}

      {isTournamentOfficial && match.status !== 'Official' && (
        <button type="button" disabled={busy} onClick={handleOfficialVerify} className="w-full flex items-center justify-center gap-1.5 bg-slate-900 text-white py-2.5 rounded-lg text-xs font-semibold">
          <ShieldCheck className="w-4 h-4 text-emerald-400" /> Verify & Mark Official (Tournament Official)
        </button>
      )}
    </div>
  );
};
