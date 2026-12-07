import { syncOfficialMatchToPassports } from '../lib/syncPlayerStats';
import React, { useState } from 'react';
import { ThumbsUp, AlertTriangle, Check } from 'lucide-react';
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
      await syncOfficialMatchToPassports(tournament, match);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md mx-auto space-y-4">
      <div className="flex items-center justify-between px-1">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Verify result</h2>
          <p className="text-xs text-gray-500 mt-0.5">{tournament.name}</p>
        </div>

        {match.status === 'Official' && (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0F9D58]">
            <Check className="w-3.5 h-3.5" /> Official
          </span>
        )}
        {match.status === 'Disputed' && (
          <span className="inline-flex items-center gap-1 text-xs font-semibold bg-red-50 text-red-700 border border-red-200 px-2.5 py-1 rounded-full">
            <AlertTriangle className="w-3.5 h-3.5" /> Disputed
          </span>
        )}
        {match.status === 'Pending' && (
          <span className="text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-1 rounded-full">
            Pending review
          </span>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-4">
        <div className="flex items-center justify-between py-2">
          <span className="font-semibold text-sm text-gray-900 truncate max-w-[35%]">{homeTeamName}</span>
          <span className="text-2xl font-bold text-gray-900">
            {match.home_score} – {match.away_score}
          </span>
          <span className="font-semibold text-sm text-gray-900 truncate max-w-[35%] text-right">{awayTeamName}</span>
        </div>

        {match.status !== 'Official' && (
          <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-gray-100">
            <button
              type="button"
              disabled={busy || voted || !currentUid}
              onClick={() => handleFanVote('confirm')}
              className="flex items-center justify-center gap-1.5 border border-gray-300 hover:bg-gray-50 text-gray-800 py-2.5 rounded-xl text-xs font-semibold disabled:opacity-40"
            >
              <ThumbsUp className="w-3.5 h-3.5 text-[#0F9D58]" /> Confirm ({match.confirm_count || 0})
            </button>
            <button
              type="button"
              disabled={busy || voted || !currentUid}
              onClick={() => handleFanVote('dispute')}
              className="flex items-center justify-center gap-1.5 border border-gray-300 hover:bg-gray-50 text-gray-800 py-2.5 rounded-xl text-xs font-semibold disabled:opacity-40"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-red-600" /> Dispute ({match.dispute_count || 0})
            </button>
          </div>
        )}
      </div>

      {isTournamentOfficial && match.status !== 'Official' && (
        <button
          type="button"
          disabled={busy}
          onClick={handleOfficialVerify}
          className="w-full bg-[#0F9D58] hover:bg-[#0D8A4D] text-white font-semibold py-3.5 rounded-xl text-sm shadow-xs"
        >
          Confirm official score
        </button>
      )}
    </div>
  );
};
