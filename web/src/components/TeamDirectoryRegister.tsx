import React, { useEffect, useState } from 'react';
import { Users, Plus, ShieldCheck } from 'lucide-react';
import {
  collection,
  addDoc,
  doc,
  updateDoc,
  arrayUnion,
  onSnapshot,
} from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import type { ClubOfficial, SquadPlayer } from '../../../shared/types';

export interface StandaloneTeam {
  id: string;
  team_name: string;
  county?: string;
  home_ground?: string;
  is_registered_club: boolean;
  owner_uid: string;
  authorized_official_ids: string[];
  staff: ClubOfficial[];
  roster: SquadPlayer[];
}

export const TeamDirectoryRegister: React.FC = () => {
  const currentUid = auth.currentUser?.uid || '';
  const [teams, setTeams] = useState<StandaloneTeam[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<string>('');

  // New team form
  const [teamName, setTeamName] = useState('');
  const [county, setCounty] = useState('Mombasa');
  const [homeGround, setHomeGround] = useState('');
  const [isRegisteredClub, setIsRegisteredClub] = useState(false);

  // Add player to selected team
  const [playerName, setPlayerName] = useState('');
  const [dob, setDob] = useState('');
  const [position, setPosition] = useState<SquadPlayer['position']>('MID');
  const [jersey, setJersey] = useState<number>(10);
  const [isCaptain, setIsCaptain] = useState(false);
  const [consentGranted, setConsentGranted] = useState(false);

  const [statusMsg, setStatusMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'teams'), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as StandaloneTeam));
      setTeams(list);
      setSelectedTeamId((prev) =>
        list.length === 0 ? '' : list.some((t) => t.id === prev) ? prev : list[0].id
      );
    });
    return () => unsub();
  }, []);

  const activeTeam = teams.find((t) => t.id === selectedTeamId) || teams[0];
  const canManageActiveTeam =
    !!currentUid &&
    !!activeTeam &&
    (activeTeam.owner_uid === currentUid ||
      (Array.isArray(activeTeam.authorized_official_ids) &&
        activeTeam.authorized_official_ids.includes(currentUid)));

  const handleRegisterTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUid) {
      setStatusMsg('Sign in first to register a team.');
      return;
    }
    if (!teamName.trim()) return;

    setSaving(true);
    setStatusMsg('');
    try {
      const docRef = await addDoc(collection(db, 'teams'), {
        team_name: teamName.trim(),
        county: county.trim(),
        home_ground: homeGround.trim(),
        is_registered_club: isRegisteredClub,
        owner_uid: currentUid,
        authorized_official_ids: [currentUid],
        staff: [],
        roster: [],
        created_at: new Date().toISOString(),
      });
      setSelectedTeamId(docRef.id);
      setTeamName('');
      setHomeGround('');
      setStatusMsg('Team registered. You can now add players to this squad.');
    } catch (err: any) {
      setStatusMsg(`Could not register team: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleRegisterPlayerDirect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTeam || !canManageActiveTeam || !consentGranted) return;

    const newPlayer: SquadPlayer = {
      player_id: `plr_${Date.now()}`,
      full_name: playerName.trim(),
      dob,
      position,
      jersey_number: Number(jersey),
      is_captain: isCaptain,
      consent_granted: true,
    };

    setSaving(true);
    setStatusMsg('');
    try {
      await updateDoc(doc(db, 'teams', activeTeam.id), {
        roster: arrayUnion(newPlayer),
      });
      setPlayerName('');
      setDob('');
      setIsCaptain(false);
      setConsentGranted(false);
      setStatusMsg(`Registered ${newPlayer.full_name} (#${newPlayer.jersey_number}) under ${activeTeam.team_name}.`);
    } catch (err: any) {
      setStatusMsg(`Could not add player: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-md mx-auto space-y-4">
      <div className="px-1">
        <h2 className="text-xl font-bold text-gray-900">Team & player registration</h2>
        <p className="text-xs text-gray-500 mt-0.5">
          Register a club or grassroots squad and add players directly
        </p>
      </div>

      <form
        onSubmit={handleRegisterTeam}
        className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-3"
      >
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#0F9D58]" />
          <h3 className="text-sm font-bold text-gray-900">Register your team</h3>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Team or squad name</label>
          <input
            type="text"
            required
            placeholder="e.g. Likoni Coastal Rangers"
            value={teamName}
            onChange={(e) => setTeamName(e.target.value)}
            className="w-full border border-gray-300 rounded-xl px-3.5 py-2 text-sm text-gray-900"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">County</label>
            <input
              type="text"
              required
              placeholder="Mombasa"
              value={county}
              onChange={(e) => setCounty(e.target.value)}
              className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm text-gray-900"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Home ground / ward</label>
            <input
              type="text"
              placeholder="Likoni Grounds"
              value={homeGround}
              onChange={(e) => setHomeGround(e.target.value)}
              className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm text-gray-900"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-gray-700">
          <input
            type="checkbox"
            checked={isRegisteredClub}
            onChange={(e) => setIsRegisteredClub(e.target.checked)}
            className="accent-[#0F9D58]"
          />
          <span>Formally registered club (leave unchecked for indigenous / ad-hoc squad)</span>
        </label>

        <button
          type="submit"
          disabled={saving}
          className="w-full bg-[#0F9D58] hover:bg-[#0D8A4D] text-white font-semibold py-2.5 rounded-xl text-sm"
        >
          {saving ? 'Saving...' : 'Register team'}
        </button>
      </form>

      {teams.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#0F9D58]" />
            <h3 className="text-sm font-bold text-gray-900">Team squad & direct player entry</h3>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Select team</label>
            <select
              value={activeTeam?.id || ''}
              onChange={(e) => setSelectedTeamId(e.target.value)}
              className="w-full border border-gray-300 rounded-xl px-3 py-2 text-xs font-semibold text-gray-900 bg-white"
            >
              {teams.map((tm) => (
                <option key={tm.id} value={tm.id}>
                  {tm.team_name} {tm.county ? `(${tm.county})` : ''} • {tm.roster?.length || 0} players
                </option>
              ))}
            </select>
          </div>

          {activeTeam && (
            <div className="divide-y divide-gray-100 border border-gray-100 rounded-xl px-3">
              {(activeTeam.roster || []).length === 0 ? (
                <p className="py-2.5 text-xs text-gray-500">No players registered on this team yet.</p>
              ) : (
                activeTeam.roster.map((p) => (
                  <div key={p.player_id} className="py-2 flex items-center justify-between text-xs">
                    <span className="font-medium text-gray-900">
                      #{p.jersey_number} {p.full_name}{' '}
                      {p.is_captain && <span className="text-[#0F9D58] font-semibold">(C)</span>}
                    </span>
                    <span className="text-gray-500 font-mono">{p.position}</span>
                  </div>
                ))
              )}
            </div>
          )}

          {canManageActiveTeam && activeTeam && (
            <form onSubmit={handleRegisterPlayerDirect} className="pt-2 border-t border-gray-100 space-y-2.5">
              <p className="text-xs font-semibold text-gray-800">
                Add player directly to {activeTeam.team_name}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  placeholder="Player full name"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  className="border border-gray-300 rounded-xl px-3 py-2 text-xs text-gray-900"
                />
                <input
                  type="date"
                  required
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="border border-gray-300 rounded-xl px-3 py-2 text-xs text-gray-900"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <select
                  value={position}
                  onChange={(e) => setPosition(e.target.value as SquadPlayer['position'])}
                  className="border border-gray-300 rounded-xl px-2 py-2 text-xs text-gray-900 bg-white"
                >
                  <option value="GK">GK</option>
                  <option value="DEF">DEF</option>
                  <option value="MID">MID</option>
                  <option value="FWD">FWD</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={99}
                  required
                  value={jersey}
                  onChange={(e) => setJersey(Number(e.target.value))}
                  className="border border-gray-300 rounded-xl px-2.5 py-2 text-xs text-gray-900"
                />
                <label className="flex items-center gap-1.5 text-xs text-gray-700 px-1">
                  <input
                    type="checkbox"
                    checked={isCaptain}
                    onChange={(e) => setIsCaptain(e.target.checked)}
                    className="accent-[#0F9D58]"
                  />
                  Captain
                </label>
              </div>

              <label className="flex items-start gap-2 text-[11px] text-gray-600">
                <input
                  type="checkbox"
                  required
                  checked={consentGranted}
                  onChange={(e) => setConsentGranted(e.target.checked)}
                  className="mt-0.5 accent-[#0F9D58]"
                />
                <span>
                  Player consents to scouting profile & stats under the Kenya Data Protection Act.
                </span>
              </label>

              <button
                type="submit"
                disabled={saving}
                className="w-full inline-flex items-center justify-center gap-1.5 bg-gray-900 hover:bg-gray-800 text-white font-semibold py-2.5 rounded-xl text-xs"
              >
                <Plus className="w-3.5 h-3.5" /> Register player
              </button>
            </form>
          )}
        </div>
      )}

      {statusMsg && (
        <p className="text-xs font-medium text-[#0F9D58] bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 rounded-xl">
          {statusMsg}
        </p>
      )}
    </div>
  );
};
