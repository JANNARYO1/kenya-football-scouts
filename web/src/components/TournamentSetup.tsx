import React, { useState } from 'react';
import { Check, Minus, Plus, UserPlus, Trash2 } from 'lucide-react';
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
  const [showOfficials, setShowOfficials] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const handleAddOfficial = () => {
    const trimmed = backupOfficialUid.trim();
    if (!trimmed || officialIds.includes(trimmed) || officialIds.length >= 3) return;
    setOfficialIds([...officialIds, trimmed]);
    setBackupOfficialUid('');
  };

  const handleRemoveOfficial = (uid: string) => {
    if (uid === currentUid) return;
    setOfficialIds(officialIds.filter((id) => id !== uid));
  };

  const handleCreateTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUid && officialIds.length === 0) {
      setStatusMsg('Tap "Sign in" at the top right before creating a tournament.');
      return;
    }
    const finalOfficials = officialIds.length > 0 ? officialIds : [currentUid];
    setSaving(true);
    try {
      await addDoc(collection(db, 'tournaments'), {
        name: name.trim(),
        location: location.trim(),
        start_datetime: new Date(startDatetime).toISOString(),
        max_teams: Number(maxTeams),
        official_ids: finalOfficials,
        status: 'Registration_Open',
        created_at: new Date().toISOString(),
      });
      setStatusMsg('Tournament created. Teams can register until kickoff.');
      setName('');
      setLocation('');
    } catch (err: any) {
      setStatusMsg(`Could not save: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-md mx-auto space-y-4">
      <div className="px-1">
        <h2 className="text-xl font-bold text-gray-900">Create tournament</h2>
        <p className="inline-flex items-center gap-1 text-xs font-medium text-[#0F9D58] mt-0.5">
          <Check className="w-3.5 h-3.5 stroke-[2.5]" /> KFS sanctioned
        </p>
      </div>

      <form onSubmit={handleCreateTournament} className="space-y-4">
        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Tournament name
            </label>
            <input
              type="text"
              required
              placeholder="Likoni December Super Cup"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-white border border-gray-300 focus:border-[#0F9D58] focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Venue
            </label>
            <input
              type="text"
              required
              placeholder="Likoni Grounds, Mombasa"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full bg-white border border-gray-300 focus:border-[#0F9D58] focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Number of teams
            </label>
            <div className="flex items-center justify-between border border-gray-300 rounded-xl px-3.5 py-2 bg-white">
              <span className="text-sm font-semibold text-gray-900">{maxTeams}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setMaxTeams((n) => Math.max(2, n - 2))}
                  className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100"
                  aria-label="Decrease teams"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setMaxTeams((n) => Math.min(64, n + 2))}
                  className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100"
                  aria-label="Increase teams"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-1.5">
              Most local cups run 8 or 16 teams.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Registration closes
            </label>
            <input
              type="datetime-local"
              required
              value={startDatetime}
              onChange={(e) => setStartDatetime(e.target.value)}
              className="w-full bg-white border border-gray-300 focus:border-[#0F9D58] focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-gray-900"
            />
          </div>

          <div className="pt-1 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setShowOfficials(!showOfficials)}
              className="text-xs font-medium text-[#0F9D58] hover:underline"
            >
              {showOfficials
                ? 'Hide tournament officials'
                : `Manage officials (${Math.max(1, officialIds.length)}/3 assigned)`}
            </button>

            {showOfficials && (
              <div className="mt-3 space-y-2.5 bg-gray-50 p-3 rounded-xl border border-gray-200">
                <p className="text-xs text-gray-600">
                  Add up to 2 backup officials who can verify scores if you are unavailable.
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Backup official user ID"
                    value={backupOfficialUid}
                    onChange={(e) => setBackupOfficialUid(e.target.value)}
                    disabled={officialIds.length >= 3}
                    className="flex-1 bg-white border border-gray-300 rounded-lg px-3 py-1.5 text-xs text-gray-900"
                  />
                  <button
                    type="button"
                    onClick={handleAddOfficial}
                    disabled={officialIds.length >= 3}
                    className="inline-flex items-center gap-1 bg-gray-900 text-white px-3 py-1.5 rounded-lg text-xs font-medium disabled:opacity-40"
                  >
                    <UserPlus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
                {officialIds.length > 0 && (
                  <ul className="space-y-1">
                    {officialIds.map((uid, idx) => (
                      <li
                        key={uid}
                        className="flex items-center justify-between text-xs bg-white px-2.5 py-1.5 rounded-lg border border-gray-200"
                      >
                        <span className="font-mono text-gray-700 truncate">
                          {uid} {idx === 0 && '(You)'}
                        </span>
                        {idx > 0 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveOfficial(uid)}
                            className="text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>

        {statusMsg && (
          <p className="text-xs font-medium text-[#0F9D58] bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 rounded-xl">
            {statusMsg}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="w-full bg-[#0F9D58] hover:bg-[#0D8A4D] text-white font-semibold py-3.5 rounded-xl text-sm shadow-xs transition"
        >
          {saving ? 'Creating...' : 'Create tournament'}
        </button>
      </form>
    </div>
  );
};
