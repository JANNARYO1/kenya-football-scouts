import React from 'react';
import { Shield, X } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const AboutModal: React.FC<Props> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#0E1512] border border-emerald-500/30 rounded-2xl p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-emerald-400" />
            <h2 className="text-base font-extrabold uppercase tracking-wide text-white">
              About KFS Scouts
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
          <p>
            <strong className="text-white">Kenya Football Scouts (KFS)</strong> is a grassroots football scouting and competition platform designed to turn local tournaments into verified player and team records.
          </p>
          <p>
            Players, referees, and local squads create standardized digital passports, tournament organizers lock rosters before kickoff, and matchday sheets are verified transparently from pitch to scout.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold uppercase tracking-wider py-2.5 rounded-xl text-xs"
        >
          Close
        </button>
      </div>
    </div>
  );
};
