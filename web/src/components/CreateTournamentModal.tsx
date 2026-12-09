import React, { useState } from 'react';
import { Trophy, X, Plus, Trash2, UserPlus } from 'lucide-react';
import { collection, addDoc, doc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { Tournament } from '../../../shared/types';

interface Props {
  uid: string;
  isOpen: boolean;
  onClose: () => void;
  onCreated: (tournament: Tournament) => void;
}

interface TeamDraft {
  team_name: string;
  official_uid: string;
}

export const CreateTournamentModal: React.FC<Props> = ({ uid, isOpen, onClose, onCreated }) => {
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [startDatetime, setStartDatetime] = useState('');
  const [maxTeams, setMaxTeams] = useState(8);

  const [matchOfficialInput, setMatchOfficialInput] = useState('');
  const [matchOfficials, setMatchOfficials] = useState<string[]>([uid]);

  const [teamNameInput, setTeamNameInput] = useState('');
  const [teamOfficialInput, setTeamOfficialInput] = useState('');
  const [teams, setTeams] = useState<TeamDraft[]>([]);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const addMatchOfficial = () => {
    const val = matchOfficialInput.trim();
    if (!val || matchOfficials.includes(val) || matchOfficials.length >= 3) return;
    setMatchOfficials([...matchOfficials, val]);
    setMatchOfficialInput('');
  };

  const addTeamEntry = () => {
    const tName = teamNameInput.trim();
    const oUid = teamOfficialInput.trim();
    if (!tName || teams.length >= maxTeams) return;
    setTeams([...teams, { team_name: tName, official_uid: oUid }]);
    setTeamNameInput('');
    setTeamOfficialInput('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        name: name.trim(),
        location: location.trim(),
        start_datetime: new Date(startDatetime).toISOString(),
        max_teams: Number(maxTeams),
        official_ids: matchOfficials,
        status: 'Registration_Open' as const,
        created_at: new Date().toISOString(),
      };
      const ref = await addDoc(collection(db, 'tournaments'), payload);

      for (let i = 0; i < teams.length; i++) {
        const entry = teams[i];
        const teamId = `${ref.id}_team_${i + 1}`;
        await setDoc(doc(db, 'tournaments', ref.id, 'teams', teamId), {
          id: teamId,
          tournament_id: ref.id,
          team_name: entry.team_name,
          is_registered_club: false,
          authorized_official_ids: entry.official_uid ? [entry.official_uid] : [],
          staff: [],
          roster: [],
        });
      }

      onCreated({ id: ref.id, ...payload });
      onClose();
    } catch (err: any) {
      setError(`Could not create tournament: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-3">
      <div className="w-full max-w-md bg-[#0E1512] border border-emerald-500/30 rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-4 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-emerald-400" />
            <h2 className="text-base font-extrabold text-white">Create Tournament</h2>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3.5 overflow-y-auto text-xs">
          <div>
            <label className="block font-medium text-slate-300 mb-1">Tournament Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-[#090D16] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-medium text-slate-300 mb-1">Venue / Area</label>
              <input
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full bg-[#090D16] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">Number of Teams</label>
              <input
                type="number"
                min={2}
                max={64}
                required
                value={maxTeams}
                onChange={(e) => setMaxTeams(Number(e.target.value))}
                className="w-full bg-[#090D16] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-300 mb-1">Kickoff Date & Time</label>
            <input
              type="datetime-local"
              required
              value={startDatetime}
              onChange={(e) => setStartDatetime(e.target.value)}
              className="w-full bg-[#090D16] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white [color-scheme:dark]"
            />
          </div>

          {/* Match Officials (Max 3) */}
          <div className="bg-[#090D16] border border-slate-800 rounded-xl p-3 space-y-2">
            <div className="flex justify-between items-center">
              <span className="font-bold text-slate-200">Match Officials ({matchOfficials.length}/3)</span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Official UID"
                value={matchOfficialInput}
                onChange={(e) => setMatchOfficialInput(e.target.value)}
                disabled={matchOfficials.length >= 3}
                className="flex-1 bg-[#0E1512] border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
              />
              <button
                type="button"
                onClick={addMatchOfficial}
                disabled={matchOfficials.length >= 3}
                className="inline-flex items-center gap-1 bg-slate-800 px-2.5 py-1.5 rounded-lg font-bold text-emerald-400 disabled:opacity-40"
              >
                <UserPlus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
            <ul className="space-y-1">
              {matchOfficials.map((id, idx) => (
                <li key={id} className="flex justify-between items-center bg-[#0E1512] px-2.5 py-1 rounded border border-slate-800 font-mono text-[11px]">
                  <span className="truncate">{id} {idx === 0 && '(Creator)'}</span>
                  {idx > 0 && (
                    <button type="button" onClick={() => setMatchOfficials(matchOfficials.filter((m) => m !== id))} className="text-rose-400">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Initial Teams & Team Officials */}
          <div className="bg-[#090D16] border border-slate-800 rounded-xl p-3 space-y-2">
            <span className="block font-bold text-slate-200">
              Participating Teams & Team Officials ({teams.length}/{maxTeams})
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                placeholder="Team name"
                value={teamNameInput}
                onChange={(e) => setTeamNameInput(e.target.value)}
                className="bg-[#0E1512] border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
              />
              <input
                type="text"
                placeholder="Team official UID"
                value={teamOfficialInput}
                onChange={(e) => setTeamOfficialInput(e.target.value)}
                className="bg-[#0E1512] border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
              />
            </div>
            <button
              type="button"
              onClick={addTeamEntry}
              disabled={teams.length >= maxTeams}
              className="inline-flex items-center gap-1 bg-slate-800 px-2.5 py-1.5 rounded-lg font-bold text-emerald-400 disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" /> Add Team Slot
            </button>
            {teams.length > 0 && (
              <ul className="space-y-1">
                {teams.map((t, idx) => (
                  <li key={idx} className="flex justify-between items-center bg-[#0E1512] px-2.5 py-1 rounded border border-slate-800">
                    <span className="truncate">
                      <strong className="text-white">{t.team_name}</strong>
                      {t.official_uid && <span className="text-slate-400 font-mono ml-1.5">({t.official_uid.slice(0, 6)})</span>}
                    </span>
                    <button type="button" onClick={() => setTeams(teams.filter((_, i) => i !== idx))} className="text-rose-400">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {error && <p className="text-rose-400">{error}</p>}

          <button
            type="submit"
            disabled={saving}
            className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold uppercase tracking-wider py-3 rounded-xl"
          >
            {saving ? 'Creating...' : 'Create Tournament'}
          </button>
        </form>
      </div>
    </div>
  );
};
