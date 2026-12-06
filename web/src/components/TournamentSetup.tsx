import React, { useState } from 'react';
import { ShieldCheck, UserPlus, Trash2, Calendar, MapPin, Users } from 'lucide-react';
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
      setStatusMsg('Official is already assigned.');
      return;
    }
    if (officialIds.length >= 3) {
      setStatusMsg('Maximum of 3 tournament officials allowed (Creator + 2 backups).');
      return;
    }
    setOfficialIds([...officialIds, trimmed]);
    setBackupOfficialUid('');
    setStatusMsg('');
  };

  const handleRemoveOfficial = (uid: string) => {
    if (uid === currentUid) return; // Creator cannot remove themselves
    setOfficialIds(officialIds.filter((id) => id !== uid));
  };

  const handleCreateTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    if (officialIds.length === 0 || officialIds.length > 3) {
      setStatusMsg('Assign between 1 and 3 tournament officials.');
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
      setStatusMsg('Tournament created! Teams can now register rosters until kickoff.');
      setName('');
      setLocation('');
    } catch (err: any) {
      setStatusMsg(`Error: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleCreateTournament} className="max-w-lg mx-auto p-4 bg-white rounded-xl shadow border space-y-4">
      <div className="flex items-center gap-2 border-b pb-3">
        <ShieldCheck className="w-6 h-6 text-emerald-600" />
        <h2 className="text-lg font-bold text-slate-900">Create Grassroots Tournament</h2>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">Tournament Name</label>
        <input
          type="text"
          required
          placeholder="e.g. Likoni December Super Cup"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full border rounded-lg px-3 py-2 text-sm"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="flex items-center gap-1 text-sm font-medium text-slate-700 mb-1">
            <MapPin className="w-4 h-4" /> Venue / Ward
          </label>
          <input
            type="text"
            required
            placeholder="e.g. Likoni Grounds, Mombasa"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="flex items-center gap-1 text-sm font-medium text-slate-700 mb-1">
            <Users className="w-4 h-4" /> Max Participating Teams
          </label>
          <input
            type="number"
            min={2}
            max={64}
            required
            value={maxTeams}
            onChange={(e) => setMaxTeams(Number(e.target.value))}
            className="w-full border rounded-lg px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="flex items-center gap-1 text-sm font-medium text-slate-700 mb-1">
          <Calendar className="w-4 h-4" /> Kickoff Date & Time (Locks Rosters Automatically)
        </label>
        <input
          type="datetime-local"
          required
          value={startDatetime}
          onChange={(e) => setStartDatetime(e.target.value)}
          className="w-full border rounded-lg px-3 py-2 text-sm"
        />
      </div>

      <div className="bg-slate-50 p-3 rounded-lg border space-y-2">
        <div className="flex justify-between items-center">
          <span className="text-sm font-semibold text-slate-800">
            Tournament Officials ({officialIds.length}/3)
          </span>
          <span className="text-xs text-slate-500">Emergency redundancy cap</span>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Enter Backup Official UID"
            value={backupOfficialUid}
            onChange={(e) => setBackupOfficialUid(e.target.value)}
            disabled={officialIds.length >= 3}
            className="flex-1 border rounded-lg px-3 py-1.5 text-sm bg-white disabled:bg-slate-100"
          />
          <button
            type="button"
            onClick={handleAddOfficial}
            disabled={officialIds.length >= 3}
            className="flex items-center gap-1 bg-slate-800 text-white px-3 py-1.5 rounded-lg text-sm disabled:opacity-40"
          >
            <UserPlus className="w-4 h-4" /> Add
          </button>
        </div>

        <ul className="space-y-1 pt-1">
          {officialIds.map((uid, idx) => (
            <li key={uid} className="flex items-center justify-between text-xs bg-white px-2.5 py-1.5 rounded border">
              <span className="font-mono truncate">
                {uid} {idx === 0 && <strong className="text-emerald-700">(Primary)</strong>}
              </span>
              {idx > 0 && (
                <button type="button" onClick={() => handleRemoveOfficial(uid)} className="text-red-600">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>

      {statusMsg && <p className="text-xs font-medium text-emerald-700">{statusMsg}</p>}

      <button
        type="submit"
        disabled={saving}
        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2.5 rounded-lg text-sm"
      >
        {saving ? 'Creating Tournament...' : 'Publish Tournament & Open Registration'}
      </button>
    </form>
  );
};
