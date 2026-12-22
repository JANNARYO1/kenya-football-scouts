
import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  MapPin,
  Users,
  ShieldCheck,
  Search,
  Plus,
  X,
  CheckCircle2,
} from 'lucide-react';
import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  writeBatch,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { UserPassport, SquadPlayer } from '../../../shared/types';
import type { StandaloneTeam } from './TeamDirectoryRegister';

interface Props {
  team: StandaloneTeam;
  uid: string | null;
  onBack: () => void;
}

export const StandaloneTeamView: React.FC<Props> = ({
  team,
  uid,
  onBack,
}) => {
  const canManage =
    !!uid &&
    (team.owner_uid === uid ||
      team.authorized_official_ids?.includes(uid));

  const [roster, setRoster] = useState<SquadPlayer[]>(team.roster || []);
  const [passports, setPassports] = useState<UserPassport[]>([]);
  const [showAddPlayer, setShowAddPlayer] = useState(false);
  const [playerQuery, setPlayerQuery] = useState('');
  const [selectedPassport, setSelectedPassport] =
    useState<UserPassport | null>(null);
  const [jerseyNumber, setJerseyNumber] = useState('');
  const [isCaptain, setIsCaptain] = useState(false);
  const [loadingPlayers, setLoadingPlayers] = useState(false);
  const [addingPlayer, setAddingPlayer] = useState(false);
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [editingJerseyNumber, setEditingJerseyNumber] = useState('');
  const [editingPosition, setEditingPosition] =
    useState<SquadPlayer['position']>('MID');
  const [editingCaptain, setEditingCaptain] = useState(false);
  const [savingPlayerEdit, setSavingPlayerEdit] = useState(false);
  const [removingPlayerId, setRemovingPlayerId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
const [isTeamMember, setIsTeamMember] = useState(false);
const [loadingMembership, setLoadingMembership] = useState(false);
  useEffect(() => {
    setRoster(team.roster || []);
  }, [team]);
useEffect(() => {
  if (!uid) {
    setIsTeamMember(false);
    return;
  }

  const loadMembership = async () => {
    setLoadingMembership(true);

    try {

      setIsTeamMember(isMember);
const membershipRef = doc(
  db,
  'teams',
  team.id,
  'members',
  uid
);

const membershipSnap = await getDoc(membershipRef);

setIsTeamMember(membershipSnap.exists());
    } catch (error) {
      console.error('Failed to check team membership:', error);
      setIsTeamMember(false);
    } finally {
      setLoadingMembership(false);
    }
  };

  loadMembership();
}, [team.id, uid]);
  useEffect(() => {
    if (!showAddPlayer) return;

    const loadPlayers = async () => {
      setLoadingPlayers(true);

      try {
        const snap = await getDocs(collection(db, 'passports'));

        const playerPassports = snap.docs
          .map((d) => d.data() as UserPassport)
          .filter(
            (passport) =>
              passport.role === 'player' &&
              passport.consent_granted === true
          );

        setPassports(playerPassports);
      } catch (error) {
        console.error('Failed to load KFS player passports:', error);
        setMessage('Could not load player passports.');
      } finally {
        setLoadingPlayers(false);
      }
    };

    loadPlayers();
  }, [showAddPlayer]);

  const existingPassportIds = useMemo(
    () =>
      new Set(
        roster
          .map((player) => player.passport_id)
          .filter(Boolean)
      ),
    [roster]
  );

  const filteredPlayers = useMemo(() => {
    const q = playerQuery.trim().toLowerCase();

    return passports
      .filter((passport) => !existingPassportIds.has(passport.uid))
      .filter((passport) => {
        if (!q) return true;

        return [
          passport.display_name,
          passport.passport_code,
          passport.county_ward,
          passport.current_team,
          passport.position,
        ].some((value) =>
          (value || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 12);
  }, [passports, playerQuery, existingPassportIds]);

  const handleSelectPlayer = (passport: UserPassport) => {
    setSelectedPassport(passport);
    setPlayerQuery(passport.display_name);
    setJerseyNumber('');
    setIsCaptain(false);
    setMessage('');
  };

  const handleAddPlayer = async () => {
    if (!selectedPassport || !uid) return;

    const jersey = Number(jerseyNumber);

    if (!jersey || jersey < 1 || jersey > 99) {
      setMessage('Enter a valid jersey number from 1 to 99.');
      return;
    }

    if (
      roster.some(
        (player) => player.passport_id === selectedPassport.uid
      )
    ) {
      setMessage('This player is already in the squad.');
      return;
    }

    setAddingPlayer(true);
    setMessage('');

    const newPlayer: SquadPlayer = {
      player_id: selectedPassport.uid,
      passport_id: selectedPassport.uid,
      full_name: selectedPassport.display_name,
      dob: selectedPassport.dob || '',
      position: selectedPassport.position || 'MID',
      jersey_number: jersey,
      is_captain: isCaptain,
      consent_granted: selectedPassport.consent_granted,
    };

    try {
      const batch = writeBatch(db);

      batch.update(doc(db, 'teams', team.id), {
        roster: arrayUnion(newPlayer),
      });

      batch.set(
        doc(db, 'teams', team.id, 'members', selectedPassport.uid),
        {
          player_uid: selectedPassport.uid,
          team_id: team.id,
          team_name: team.team_name,
          full_name: newPlayer.full_name,
          joined_at: new Date().toISOString(),
        }
      );

      await batch.commit();

      setRoster((previous) => [...previous, newPlayer]);
      setSelectedPassport(null);
      setPlayerQuery('');
      setJerseyNumber('');
      setIsCaptain(false);
      setMessage(`${newPlayer.full_name} added to the squad.`);
    } catch (error) {
      console.error('Failed to add player to team:', error);
      setMessage('Could not add player. Please try again.');
    } finally {
      setAddingPlayer(false);
    }
  };

  const closeAddPlayer = () => {
    setShowAddPlayer(false);
    setSelectedPassport(null);
    setPlayerQuery('');
    setJerseyNumber('');
    setIsCaptain(false);
    setMessage('');
  };

  const startEditingPlayer = (player: SquadPlayer) => {
    setEditingPlayerId(player.player_id);
    setEditingJerseyNumber(String(player.jersey_number || ''));
    setEditingPosition(player.position);
    setEditingCaptain(player.is_captain);
    setMessage('');
  };

  const cancelEditingPlayer = () => {
    setEditingPlayerId(null);
    setEditingJerseyNumber('');
    setEditingPosition('MID');
    setEditingCaptain(false);
  };

  const handleSavePlayerEdit = async () => {
    if (!uid || !editingPlayerId) return;

    const jersey = Number(editingJerseyNumber);

    if (!jersey || jersey < 1 || jersey > 99) {
      setMessage('Enter a valid jersey number from 1 to 99.');
      return;
    }

    if (
      roster.some(
        (player) =>
          player.player_id !== editingPlayerId &&
          player.jersey_number === jersey
      )
    ) {
      setMessage('That jersey number is already in use.');
      return;
    }

    setSavingPlayerEdit(true);
    setMessage('');

    const updatedRoster = roster.map((player) => ({
      ...player,
      jersey_number:
        player.player_id === editingPlayerId
          ? jersey
          : player.jersey_number,
      position:
        player.player_id === editingPlayerId
          ? editingPosition
          : player.position,
      is_captain: editingCaptain
        ? player.player_id === editingPlayerId
        : player.is_captain,
    }));

    try {
      await updateDoc(doc(db, 'teams', team.id), {
        roster: updatedRoster,
      });

      setRoster(updatedRoster);
      cancelEditingPlayer();
      setMessage('Squad player updated successfully.');
    } catch (error) {
      console.error('Failed to update squad player:', error);
      setMessage('Could not update player. Please try again.');
    } finally {
      setSavingPlayerEdit(false);
    }
  };

  const handleRemovePlayer = async (player: SquadPlayer) => {
    if (!uid || !canManage) return;

    const confirmed = window.confirm(
      `Remove ${player.full_name} from ${team.team_name}?`
    );

    if (!confirmed) return;

    setRemovingPlayerId(player.player_id);
    setMessage('');

    const updatedRoster = roster.filter(
      (item) => item.player_id !== player.player_id
    );

    try {
      await updateDoc(doc(db, 'teams', team.id), {
        roster: updatedRoster,
      });

      setRoster(updatedRoster);

      if (editingPlayerId === player.player_id) {
        cancelEditingPlayer();
      }

      setMessage(`${player.full_name} was removed from the squad.`);
    } catch (error) {
      console.error('Failed to remove squad player:', error);
      setMessage('Could not remove player. Please try again.');
    } finally {
      setRemovingPlayerId(null);
    }
  };
  const handleLeaveTeam = async () => {
    if (!uid || !isTeamMember || canManage) return;

    const confirmed = window.confirm(
      `Leave ${team.team_name}? You will be removed from this team's squad.`
    );

    if (!confirmed) return;

    setLoadingMembership(true);
    setMessage('');

    try {
      await deleteDoc(
        doc(db, 'teams', team.id, 'members', uid)
      );

      setIsTeamMember(false);

      setRoster((previous) =>
        previous.filter(
          (player) =>
            player.player_id !== uid &&
            player.passport_id !== uid
        )
      );

      setMessage(`You left ${team.team_name}.`);
    } catch (error) {
      console.error('Failed to leave team:', error);
      setMessage('Could not leave the team. Please try again.');
    } finally {
      setLoadingMembership(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      <section className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-sm">
        <div className="bg-gradient-to-br from-emerald-700 to-emerald-900 px-5 py-6 text-white">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center">
              <ShieldCheck className="w-8 h-8" />
            </div>

            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-100">
                KFS Team
              </p>
              <h1 className="text-xl font-extrabold truncate">
                {team.team_name}
              </h1>

              {(team.county || team.home_ground) && (
                <div className="flex items-center gap-1.5 mt-1 text-xs text-emerald-100">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>
                    {[team.home_ground, team.county]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="p-4 grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-700" />
              <span className="text-xs font-semibold text-slate-600">
                Squad
              </span>
            </div>
            <p className="text-xl font-extrabold text-slate-900 mt-1">
              {team.roster?.length || 0}
            </p>
            <p className="text-[10px] text-slate-500">
              registered players
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <span className="text-xs font-semibold text-slate-600">
                Status
              </span>
            </div>
            <p className="text-sm font-extrabold text-slate-900 mt-2">
              {team.is_registered_club
                ? 'Registered Club'
                : 'Grassroots Squad'}
            </p>
          </div>
        </div>
      </section>

      <section className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3 gap-3">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">
              Squad
            </h2>
            <p className="text-[11px] text-slate-500">
              Players currently linked to this team
            </p>
          </div>

          <div className="flex items-center gap-2">
            {canManage && (
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-lg">
                Manager
              </span>
            )}

            {canManage && (
              <button
                type="button"
                onClick={() => setShowAddPlayer(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-2.5 py-2 text-[11px] font-bold text-white hover:bg-emerald-800"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Player
              </button>
            )}
          </div>
        </div>

        {message && (
          <div className="mb-3 rounded-lg bg-emerald-50 border border-emerald-100 px-3 py-2 text-[11px] font-medium text-emerald-800">
            {message}
          </div>
        )}

        {(roster || []).length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-5 text-center">
            <Users className="w-6 h-6 mx-auto text-slate-300" />
            <p className="text-xs font-semibold text-slate-600 mt-2">
              No players linked yet
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              The team manager can build the squad from KFS player passports.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {roster.map((player) => {
              const isEditing = editingPlayerId === player.player_id;
              const isRemoving = removingPlayerId === player.player_id;

              return (
                <div
                  key={player.player_id}
                  className="py-3 border-b border-slate-100 last:border-0"
                >
                  {isEditing && canManage ? (
                    <div className="space-y-3">
                      <div>
                        <p className="text-xs font-extrabold text-slate-900">
                          Edit {player.full_name}
                        </p>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          Update squad details without changing the player's KFS passport.
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <label className="text-[10px] font-semibold text-slate-600">
                          Jersey number
                          <input
                            type="number"
                            min="1"
                            max="99"
                            value={editingJerseyNumber}
                            onChange={(event) =>
                              setEditingJerseyNumber(event.target.value)
                            }
                            className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs outline-none focus:border-emerald-500"
                          />
                        </label>

                        <label className="text-[10px] font-semibold text-slate-600">
                          Position
                          <select
                            value={editingPosition}
                            onChange={(event) =>
                              setEditingPosition(
                                event.target.value as SquadPlayer['position']
                              )
                            }
                            className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs outline-none focus:border-emerald-500"
                          >
                            <option value="GK">GK</option>
                            <option value="DEF">DEF</option>
                            <option value="MID">MID</option>
                            <option value="FWD">FWD</option>
                          </select>
                        </label>
                      </div>

                      <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-700">
                        <input
                          type="checkbox"
                          checked={editingCaptain}
                          onChange={(event) =>
                            setEditingCaptain(event.target.checked)
                          }
                          className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                        />
                        Captain
                      </label>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleSavePlayerEdit}
                          disabled={savingPlayerEdit}
                          className="flex-1 rounded-lg bg-emerald-700 px-3 py-2 text-[11px] font-bold text-white disabled:opacity-50"
                        >
                          {savingPlayerEdit ? 'Saving...' : 'Save changes'}
                        </button>

                        <button
                          type="button"
                          onClick={cancelEditingPlayer}
                          disabled={savingPlayerEdit}
                          className="rounded-lg border border-slate-200 px-3 py-2 text-[11px] font-semibold text-slate-600 disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 truncate">
                          #{player.jersey_number || '-'} {player.full_name}
                          {player.is_captain && (
                            <span className="ml-1.5 text-emerald-700">(C)</span>
                          )}
                        </p>

                        <p className="text-[10px] text-slate-500">
                          {player.position}
                          {player.passport_id && ' · KFS Passport linked'}
                        </p>
                      </div>

                      {canManage && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditingPlayer(player)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-50"
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            onClick={() => handleRemovePlayer(player)}
                            disabled={isRemoving}
                            className="rounded-lg border border-red-200 px-2.5 py-1.5 text-[10px] font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                          >
                            {isRemoving ? 'Removing...' : 'Remove'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>


      {isTeamMember && !canManage && (
        <section className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-slate-900">
                Your team membership
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                You are currently registered in this squad.
              </p>
            </div>

            <button
              type="button"
              onClick={handleLeaveTeam}
              disabled={loadingMembership}
              className="shrink-0 rounded-lg border border-red-200 bg-white px-3 py-2 text-[10px] font-bold text-red-600 hover:bg-red-50 disabled:opacity-50"
            >
              {loadingMembership ? 'Leaving...' : 'Leave team'}
            </button>
          </div>
        </section>
      )}

      {showAddPlayer && canManage && (
        <section className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                Add KFS Player
              </h2>
              <p className="text-[11px] text-slate-500">
                Add an existing registered player to this squad.
              </p>
            </div>

            <button
              type="button"
              onClick={closeAddPlayer}
              className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />

            <input
              value={playerQuery}
              onChange={(event) => {
                setPlayerQuery(event.target.value);
                setSelectedPassport(null);
              }}
              placeholder="Search player name or KFS passport..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2.5 text-xs outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          {loadingPlayers ? (
            <p className="text-[11px] text-slate-400 py-4 text-center">
              Loading registered KFS players...
            </p>
          ) : selectedPassport ? (
            <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-extrabold text-slate-900">
                    {selectedPassport.display_name}
                  </p>
                  <p className="text-[10px] text-emerald-800 mt-0.5">
                    {selectedPassport.passport_code}
                    {selectedPassport.position
                      ? ` · ${selectedPassport.position}`
                      : ''}
                  </p>
                </div>

                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
              </div>

              <div className="grid grid-cols-2 gap-2 mt-3">
                <label className="text-[10px] font-semibold text-slate-600">
                  Jersey number
                  <input
                    type="number"
                    min="1"
                    max="99"
                    value={jerseyNumber}
                    onChange={(event) =>
                      setJerseyNumber(event.target.value)
                    }
                    placeholder="e.g. 10"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs outline-none focus:border-emerald-500"
                  />
                </label>

                <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 mt-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isCaptain}
                    onChange={(event) =>
                      setIsCaptain(event.target.checked)
                    }
                    className="accent-emerald-700"
                  />
                  <span className="text-[10px] font-semibold text-slate-600">
                    Captain
                  </span>
                </label>
              </div>

              <button
                type="button"
                onClick={handleAddPlayer}
                disabled={addingPlayer}
                className="w-full mt-3 rounded-xl bg-emerald-700 px-3 py-2.5 text-xs font-bold text-white disabled:opacity-50"
              >
                {addingPlayer ? 'Adding player...' : 'Add to squad'}
              </button>
            </div>
          ) : (
            <div className="mt-3 space-y-1.5">
              {filteredPlayers.map((passport) => (
                <button
                  key={passport.uid}
                  type="button"
                  onClick={() => handleSelectPlayer(passport)}
                  className="w-full flex items-center justify-between gap-3 rounded-xl border border-slate-100 px-3 py-2.5 text-left hover:bg-emerald-50 hover:border-emerald-100"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 truncate">
                      {passport.display_name}
                    </p>
                    <p className="text-[10px] text-slate-500 truncate">
                      {passport.passport_code}
                      {passport.position
                        ? ` · ${passport.position}`
                        : ''}
                      {passport.county_ward
                        ? ` · ${passport.county_ward}`
                        : ''}
                    </p>
                  </div>

                  <Plus className="w-4 h-4 text-emerald-700 shrink-0" />
                </button>
              ))}

              {filteredPlayers.length === 0 && (
                <p className="text-[11px] text-slate-400 text-center py-4">
                  No available KFS player passports found.
                </p>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
