import React, { useState } from 'react';
import { ShieldCheck, UserPlus, Trash2, Calendar, MapPin, Users, Trophy } from 'lucide-react';
import { collection, addDoc } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';

export const TournamentSetup: React.FC = () => {
  const currentUid = auth.currentUser?.uid || '';
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [startDatetime, setStartDatetime] = useState('');
  const [maxTeams, setMaxTeams] = useState(8);
  const [backupOfficialUid, setBackupOfficialUid] = useState('');
  const [officialIds, setOfficialIds] = useState<string[]>(currentUid ? [currentUid] : []);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const handleAddOfficial = () => {
    const trimmed = backupOfficialUid.trim();
    if (!trimmed) return;
    if (officialIds.includes(trimmed)) {
      setStatusMsg('Official UID already assigned.');
      return;
    }
    if (officialIds.length >= 3) {
      setStatusMsg('Max 3 tournament officials allowed.');
      return;
    }
    setOfficialIds([...officialIds, trimmed]);
    setBackupOfficialUid('');
    setStatusMsg('');
  };

  const handleRemoveOfficial = (uid: string) => {
    if (uid === currentUid) return;
    setOfficialIds(officialIds.filter((id) => id !== uid));
  };

  const handleCreateTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    if (officialIds.length === 0 || officialIds.length > 3) {
      setStatusMsg('Assign 1 to 3 tournament officials first (Sign In above).');
      return;
    }
    setSaving(true);
    try {
      await addDoc(collection(db, 'tournaments'), {
        name: name.trim(),
        location: location.trim(),
        start_datetime: new Date(startDatetime).toISOString(),
        max_teams: Number(maxTeams),
        official_ids: officialIds,
        status: 'Registration_Open',
        created_at: new Date().toISOString(),
      });
      setStatusMsg('COMPETITION PUBLISHED • ROSTER REGISTRATION LIVE');
      setName('');
      setLocation('');
    } catch (err: any) {
      setStatusMsg(`Error: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleCreateTournament}
      className="max-w-lg mx-auto bg-[#111827] border border-slate-800 rounded-2xl overflow-hidden shadow-2xl"
    >
      <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-slate-900 px-4 py-3.5 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center">
            <Trophy className="w-4 h-4 text-emerald-400" />
          </div>
          <div>
            <span className="text-[10px] font-bold tracking-widest uppercase text-emerald-400 block">
              Competition Ops
            </span>
            <h2 className="text-xl font-extrabold uppercase text-white leading-none">
              New Grassroots Cup
            </h2>
          </div>
        </div>
        <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
          KFS Sanctioned
        </span>
      </div>

      <div className="p-4 space-y-4">
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
            Competition Title
          </label>
          <input
            type="text"
            required
            placeholder="e.g. LIKONI DECEMBER SUPER CUP"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full bg-[#090D16] border border-slate-700 focus:border-emerald-500 focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              <MapPin className="w-3.5 h-3.5 text-emerald-400" /> Ground / Ward
            </label>
            <input
              type="text"
              required
              placeholder="Likoni Grounds, Mombasa"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full bg-[#090D16] border border-slate-700 focus:border-emerald-500 focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600"
            />
          </div>

          <div>
            <label className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              <Users className="w-3.5 h-3.5 text-emerald-400" /> Squad Slots
            </label>
            <input
              type="number"
              min={2}
              max={64}
              required
              value={maxTeams}
              onChange={(e) => setMaxTeams(Number(e.target.value))}
              className="w-full bg-[#090D16] border border-slate-700 focus:border-emerald-500 focus:outline-none rounded-xl px-3.5 py-2.5 text-sm font-bold text-white tabular-nums"
            />
          </div>
        </div>

        <div>
          <label className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
            <Calendar className="w-3.5 h-3.5 text-amber-400" /> Kickoff Lock Deadline
          </label>
          <input
            type="datetime-local"
            required
            value={startDatetime}
            onChange={(e) => setStartDatetime(e.target.value)}
            className="w-full bg-[#090D16] border border-slate-700 focus:border-emerald-500 focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-white [color-scheme:dark]"
          />
          <p className="text-[11px] text-slate-500 mt-1">
            Rosters and team names freeze automatically at kickoff.
          </p>
        </div>

        <div className="bg-[#090D16] p-3.5 rounded-xl border border-slate-800 space-y-2.5">
          <div className="flex justify-between items-center">
            <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-200">
              <ShieldCheck className="w-4 h-4 text-emerald-400" /> Match Officials ({officialIds.length}/3)
            </span>
            <span className="text-[10px] uppercase tracking-wider text-amber-400 font-semibold">
              Emergency Backup Cap
            </span>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Paste Backup Official UID"
              value={backupOfficialUid}
              onChange={(e) => setBackupOfficialUid(e.target.value)}
              disabled={officialIds.length >= 3}
              className="flex-1 bg-[#111827] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-600 disabled:opacity-40"
            />
            <button
              type="button"
              onClick={handleAddOfficial}
              disabled={officialIds.length >= 3}
              className="flex items-center gap-1 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white px-3 py-2 rounded-lg text-xs font-bold uppercase disabled:opacity-40"
            >
              <UserPlus className="w-3.5 h-3.5 text-emerald-400" /> Add
            </button>
          </div>

          <ul className="space-y-1.5">
            {officialIds.map((uid, idx) => (
              <li
                key={uid}
                className="flex items-center justify-between text-xs bg-[#111827] px-3 py-2 rounded-lg border border-slate-800"
              >
                <span className="font-mono text-slate-300 truncate">
                  {uid}{' '}
                  {idx === 0 && (
                    <span className="ml-1.5 text-[10px] font-sans font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400">
                      Lead
                    </span>
                  )}
                </span>
                {idx > 0 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveOfficial(uid)}
                    className="text-rose-400 hover:text-rose-300"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>

        {statusMsg && (
          <div className="text-xs font-bold uppercase tracking-wide text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-3 py-2 rounded-lg">
            {statusMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display text-lg font-extrabold uppercase tracking-wider py-3 rounded-xl shadow-lg shadow-emerald-500/20 transition"
        >
          {saving ? 'Publishing...' : 'Launch Competition & Open Squads'}
        </button>
      </div>
    </form>
  );
};
