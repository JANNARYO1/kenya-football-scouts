import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  UserPlus,
  IdCard,
  Shield,
  Flag,
  User,
  SlidersHorizontal,
  X,
  Trophy,
  ShieldCheck,
} from 'lucide-react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { UserPassport } from '../../../shared/types';

interface Props {
  uid: string | null;
  myPassport: UserPassport | null;
  onOpenCreateModal: () => void;
  initialSearch?: string;
}

interface PlayerRecord {
  id: string;
  uid?: string;
  player_code?: string;
  full_name?: string;
  dob?: string;
  county?: string;
  position?: 'GK' | 'DEF' | 'MID' | 'FWD';
  preferred_foot?: string;
  club_name?: string;
  clubs?: string[];
  photo_url?: string;
  consent_granted?: boolean;

  career_stats?: {
    matches_played?: number;
    appearances?: number;
    goals?: number;
    assists?: number;
    yellow_cards?: number;
    red_cards?: number;
  };

  tournament_history?: Array<{
    tournament_id: string;
    tournament_name: string;
    year?: number;
    matches_played?: number;
    goals?: number;
    assists?: number;
    yellow_cards?: number;
    red_cards?: number;
    team_name?: string;
  }>;
}

export const PassportsView: React.FC<Props> = ({
  uid,
  myPassport,
  onOpenCreateModal,
  initialSearch = '',
}) => {
  const [query, setQuery] = useState(initialSearch);

  const [allPassports, setAllPassports] = useState<UserPassport[]>([]);
  const [players, setPlayers] = useState<PlayerRecord[]>([]);

  const [roleFilter, setRoleFilter] = useState('all');
  const [positionFilter, setPositionFilter] = useState('all');
  const [countyFilter, setCountyFilter] = useState('all');
  const [teamFilter, setTeamFilter] = useState('all');

  const [loading, setLoading] = useState(true);

  const [selectedPlayer, setSelectedPlayer] =
    useState<UserPassport | null>(null);

useEffect(() => {
  const handlePopState = () => {
    setSelectedPlayer(null);
  };

  window.addEventListener('popstate', handlePopState);

  return () => {
    window.removeEventListener('popstate', handlePopState);
  };
}, []);

  useEffect(() => {
    setQuery(initialSearch);
  }, [initialSearch]);

  useEffect(() => {
    const loadPassportsAndPlayers = async () => {
      try {
        const [passportSnap, playerSnap] = await Promise.all([
          getDocs(collection(db, 'passports')),
          getDocs(collection(db, 'players')),
        ]);

        setAllPassports(
          passportSnap.docs.map(
            (d) => d.data() as UserPassport
          )
        );

        setPlayers(
          playerSnap.docs.map(
            (d) =>
              ({
                id: d.id,
                ...d.data(),
              }) as PlayerRecord
          )
        );
      } catch (error) {
        console.error(
          'Failed to load passports and player records:',
          error
        );
      } finally {
        setLoading(false);
      }
    };

    loadPassportsAndPlayers();
  }, [myPassport]);

  const counties = useMemo(
    () =>
      [
        ...new Set(
          allPassports
            .map((p) => p.county_ward)
            .filter(Boolean)
        ),
      ].sort(),
    [allPassports]
  );

  const teams = useMemo(
    () =>
      [
        ...new Set(
          allPassports
            .map((p) => p.current_team)
            .filter(Boolean) as string[]
        ),
      ].sort(),
    [allPassports]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();

    return allPassports.filter((p) => {
      const matchesText =
        !q ||
        [
          p.display_name,
          p.passport_code,
          p.role,
          p.position,
          p.county_ward,
          p.current_team,
        ].some((value) =>
          (value || '').toLowerCase().includes(q)
        );

      return (
        matchesText &&
        (roleFilter === 'all' ||
          p.role === roleFilter) &&
        (positionFilter === 'all' ||
          p.position === positionFilter) &&
        (countyFilter === 'all' ||
          p.county_ward === countyFilter) &&
        (teamFilter === 'all' ||
          p.current_team === teamFilter)
      );
    });
  }, [
    allPassports,
    query,
    roleFilter,
    positionFilter,
    countyFilter,
    teamFilter,
  ]);

  const getPlayerRecord = (
    passport: UserPassport
  ): PlayerRecord | undefined => {
    const exactUid = players.find(
      (player) =>
        player.uid === passport.uid ||
        player.id === passport.uid
    );

    if (exactUid) {
      return exactUid;
    }

    const passportName = passport.display_name
      .trim()
      .toLowerCase();

    return players.find(
      (player) =>
        (player.full_name || '').trim().toLowerCase() ===
        passportName
    );
  };

  const selectedPlayerRecord = selectedPlayer
    ? getPlayerRecord(selectedPlayer)
    : undefined;

  const career = selectedPlayerRecord?.career_stats || {};

  const appearances =
    career.matches_played ??
    career.appearances ??
    0;

  const goals = career.goals ?? 0;
  const assists = career.assists ?? 0;
  const yellowCards = career.yellow_cards ?? 0;
  const redCards = career.red_cards ?? 0;

  return (
    <div className="max-w-md mx-auto space-y-4">

      {uid && !myPassport && (
        <div className="bg-emerald-950/50 border border-emerald-500/40 rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
              No Passport Linked
            </p>

            <p className="text-xs text-slate-300 mt-0.5">
              Create your Player, Referee, or Team profile.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenCreateModal}
            className="shrink-0 inline-flex items-center gap-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold uppercase px-3 py-2 rounded-xl"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Create
          </button>
        </div>
      )}

      {myPassport && (
        <div className="bg-gradient-to-r from-emerald-950/80 to-[#0E1512] border border-emerald-500/40 rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">
              My Verified {myPassport.role} Passport
            </span>

            <span className="text-[11px] font-mono font-bold text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded border border-emerald-500/30">
              {myPassport.passport_code}
            </span>
          </div>

          <h3 className="text-lg font-extrabold text-white">
            {myPassport.display_name}
          </h3>

          <p className="text-xs text-slate-400">
            {myPassport.county_ward}
            {myPassport.position
              ? ` • ${myPassport.position}`
              : ''}
            {myPassport.fkf_badge_level
              ? ` • ${myPassport.fkf_badge_level}`
              : ''}
            {myPassport.home_ground
              ? ` • Home: ${myPassport.home_ground}`
              : ''}
          </p>
        </div>
      )}

      <div className="bg-[#0E1512] border border-slate-800 rounded-2xl p-4 space-y-3.5">

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center shrink-0">
            <IdCard className="w-5 h-5 text-slate-950" />
          </div>

          <div>
            <h2 className="text-base font-extrabold uppercase tracking-wide text-white">
              Scouting Passports
            </h2>

            <p className="text-[11px] uppercase tracking-wider text-slate-400">
              Players, Referees & Squads
            </p>
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />

          <input
            type="text"
            placeholder="Search name, passport ID, role, or position"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-white text-slate-900 placeholder:text-slate-400 rounded-full pl-10 pr-4 py-2.5 text-xs font-medium focus:outline-none"
          />
        </div>

        <div className="rounded-xl border border-slate-700 bg-[#111C17] p-3 space-y-2.5">

          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-emerald-300">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filter players and records
          </div>

          <div className="grid grid-cols-2 gap-2">

            <label className="text-[10px] text-slate-300">
              Profile type

              <select
                value={roleFilter}
                onChange={(e) =>
                  setRoleFilter(e.target.value)
                }
                className="mt-1 w-full rounded-lg bg-white text-slate-900 px-2 py-2 text-xs"
              >
                <option value="all">All types</option>
                <option value="player">Players</option>
                <option value="referee">Referees</option>
                <option value="team">Teams</option>
              </select>
            </label>

            <label className="text-[10px] text-slate-300">
              Position

              <select
                value={positionFilter}
                onChange={(e) =>
                  setPositionFilter(e.target.value)
                }
                className="mt-1 w-full rounded-lg bg-white text-slate-900 px-2 py-2 text-xs"
              >
                <option value="all">All positions</option>
                <option value="GK">Goalkeeper</option>
                <option value="DEF">Defender</option>
                <option value="MID">Midfielder</option>
                <option value="FWD">Forward</option>
              </select>
            </label>

            <label className="text-[10px] text-slate-300">
              County / ward

              <select
                value={countyFilter}
                onChange={(e) =>
                  setCountyFilter(e.target.value)
                }
                className="mt-1 w-full rounded-lg bg-white text-slate-900 px-2 py-2 text-xs"
              >
                <option value="all">
                  All counties / wards
                </option>

                {counties.map((county) => (
                  <option key={county} value={county}>
                    {county}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-[10px] text-slate-300">
              Current team

              <select
                value={teamFilter}
                onChange={(e) =>
                  setTeamFilter(e.target.value)
                }
                className="mt-1 w-full rounded-lg bg-white text-slate-900 px-2 py-2 text-xs"
              >
                <option value="all">All teams</option>

                {teams.map((team) => (
                  <option key={team} value={team}>
                    {team}
                  </option>
                ))}
              </select>
            </label>

          </div>

          <div className="flex items-center justify-between">
            <span className="text-[10px] text-slate-400">
              {filtered.length} matching records
            </span>

            <button
              type="button"
              onClick={() => {
                setQuery('');
                setRoleFilter('all');
                setPositionFilter('all');
                setCountyFilter('all');
                setTeamFilter('all');
              }}
              className="text-[10px] font-bold text-emerald-300"
            >
              Clear filters
            </button>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-800/80 space-y-2">

          {loading ? (
            <p className="text-center text-xs text-slate-400 py-6">
              Loading passports...
            </p>
          ) : filtered.length === 0 ? (
            <p className="text-center text-xs text-slate-400 py-6">
              No passports found matching "{query}".
            </p>
          ) : (
            filtered.map((p) => (
              <div
                key={p.uid}
                className="flex items-center justify-between gap-2 bg-[#090D16] border border-slate-800 rounded-xl px-3 py-2.5"
              >

                <div className="flex items-center gap-2.5 min-w-0">

                  <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center text-emerald-400 shrink-0">
                    {p.role === 'player' && (
                      <User className="w-4 h-4" />
                    )}

                    {p.role === 'referee' && (
                      <Flag className="w-4 h-4" />
                    )}

                    {p.role === 'team' && (
                      <Shield className="w-4 h-4" />
                    )}
                  </div>

                  <div className="truncate">
                    <p className="text-sm font-bold text-white truncate">
                      {p.display_name}
                    </p>

                    <p className="text-[11px] text-slate-400 truncate">
                      {p.county_ward}
                      {p.position
                        ? ` • ${p.position}`
                        : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">

                  {p.role === 'player' && (
                    <button
                      type="button"
onClick={() => {
  setSelectedPlayer(p);
  window.history.pushState(
    { kfsPlayerProfile: true },
    '',
    window.location.href
  );
}}
                      className="text-[10px] font-extrabold px-2.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                    >
                      Check Profile
                    </button>
                  )}

                  <span className="hidden sm:inline-block text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-slate-800 text-emerald-400 border border-slate-700">
                    {p.role}
                  </span>
                </div>

              </div>
            ))
          )}

        </div>
      </div>

      {/* PLAYER PROFILE MODAL */}
      {selectedPlayer && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-3">

          <div className="w-full max-w-md max-h-[92vh] overflow-y-auto bg-white rounded-3xl shadow-2xl">

            {/* Modal header */}
            <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">

              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-700">
                  KFS Player Profile
                </p>

                <h2 className="text-base font-extrabold text-slate-900">
                  Identity & Statistics
                </h2>
              </div>

              <button
                type="button"
onClick={() => window.history.back()}                className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center"
              >
                <X className="w-5 h-5 text-slate-700" />
              </button>

            </div>

            <div className="p-4 space-y-4">

              {/* IDENTITY */}
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">

                <div className="flex items-start gap-3">

                  <div className="w-16 h-16 rounded-2xl overflow-hidden bg-emerald-100 shrink-0 flex items-center justify-center">

                    {selectedPlayerRecord?.photo_url ? (
                      <img
                        src={selectedPlayerRecord.photo_url}
                        alt={selectedPlayer.display_name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-xl font-extrabold text-emerald-700">
                        {selectedPlayer.display_name
                          .slice(0, 2)
                          .toUpperCase()}
                      </span>
                    )}

                  </div>

                  <div className="min-w-0 flex-1">

                    <div className="flex items-center gap-2 flex-wrap">

                      <h3 className="text-lg font-extrabold text-slate-900">
                        {selectedPlayer.display_name}
                      </h3>

                      {selectedPlayer.position && (
                        <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                          {selectedPlayer.position}
                        </span>
                      )}

                    </div>

                    <p className="text-[11px] font-mono text-emerald-700 mt-1">
                      {selectedPlayer.passport_code}
                    </p>

                    <p className="text-xs text-slate-600 mt-1">
                      {selectedPlayer.current_team ||
                        selectedPlayerRecord?.club_name ||
                        selectedPlayerRecord?.clubs?.[0] ||
                        'Team not recorded'}
                    </p>

                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 mt-4">

                  <div className="bg-white rounded-xl p-2.5">
                    <p className="text-[10px] text-slate-500">
                      Date of birth
                    </p>

                    <p className="text-xs font-bold text-slate-900">
                      {selectedPlayer.dob ||
                        selectedPlayerRecord?.dob ||
                        'Not recorded'}
                    </p>
                  </div>

                  <div className="bg-white rounded-xl p-2.5">
                    <p className="text-[10px] text-slate-500">
                      County / ward
                    </p>

                    <p className="text-xs font-bold text-slate-900">
                      {selectedPlayer.county_ward ||
                        selectedPlayerRecord?.county ||
                        'Not recorded'}
                    </p>
                  </div>

                  <div className="bg-white rounded-xl p-2.5">
                    <p className="text-[10px] text-slate-500">
                      Position
                    </p>

                    <p className="text-xs font-bold text-slate-900">
                      {selectedPlayer.position ||
                        selectedPlayerRecord?.position ||
                        'Not recorded'}
                    </p>
                  </div>

                  <div className="bg-white rounded-xl p-2.5">
                    <p className="text-[10px] text-slate-500">
                      Preferred foot
                    </p>

                    <p className="text-xs font-bold text-slate-900">
                      {selectedPlayer.preferred_foot ||
                        selectedPlayerRecord?.preferred_foot ||
                        'Not recorded'}
                    </p>
                  </div>

                </div>

                {selectedPlayer.consent_granted && (
                  <div className="mt-3 inline-flex items-center gap-1.5 text-[10px] font-bold text-emerald-800 bg-white border border-emerald-200 px-2.5 py-1.5 rounded-full">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Player consent recorded
                  </div>
                )}

              </div>

              {/* CAREER STATS */}
              <div>

                <div className="flex items-center justify-between mb-2">

                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                      Official record
                    </p>

                    <h3 className="text-sm font-extrabold text-slate-900">
                      Career statistics
                    </h3>
                  </div>

                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-full">
                    KFS
                  </span>

                </div>

                <div className="grid grid-cols-5 gap-1.5">

                  <div className="bg-slate-50 border border-slate-200 rounded-xl py-3 text-center">
                    <p className="text-lg font-extrabold text-slate-900">
                      {appearances}
                    </p>
                    <p className="text-[9px] font-bold text-slate-500">
                      APPS
                    </p>
                  </div>

                  <div className="bg-slate-50 border border-slate-200 rounded-xl py-3 text-center">
                    <p className="text-lg font-extrabold text-slate-900">
                      {goals}
                    </p>
                    <p className="text-[9px] font-bold text-slate-500">
                      GOALS
                    </p>
                  </div>

                  <div className="bg-slate-50 border border-slate-200 rounded-xl py-3 text-center">
                    <p className="text-lg font-extrabold text-slate-900">
                      {assists}
                    </p>
                    <p className="text-[9px] font-bold text-slate-500">
                      ASSISTS
                    </p>
                  </div>

                  <div className="bg-slate-50 border border-slate-200 rounded-xl py-3 text-center">
                    <p className="text-lg font-extrabold text-slate-900">
                      {yellowCards}
                    </p>
                    <p className="text-[9px] font-bold text-slate-500">
                      YC
                    </p>
                  </div>

                  <div className="bg-slate-50 border border-slate-200 rounded-xl py-3 text-center">
                    <p className="text-lg font-extrabold text-slate-900">
                      {redCards}
                    </p>
                    <p className="text-[9px] font-bold text-slate-500">
                      RC
                    </p>
                  </div>

                </div>

                {!selectedPlayerRecord && (
                  <p className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-3 mt-2">
                    The player's passport exists, but a matching football
                    record was not found in the players collection.
                  </p>
                )}

              </div>

              {/* TOURNAMENT HISTORY */}
              <div>

                <div className="flex items-center gap-2 mb-2">
                  <Trophy className="w-4 h-4 text-emerald-700" />

                  <h3 className="text-sm font-extrabold text-slate-900">
                    Tournament history
                  </h3>
                </div>

                {selectedPlayerRecord?.tournament_history &&
                selectedPlayerRecord.tournament_history.length > 0 ? (

                  <div className="space-y-2">

                    {selectedPlayerRecord.tournament_history.map(
                      (item, index) => (
                        <div
                          key={`${item.tournament_id}-${index}`}
                          className="border border-slate-200 rounded-xl p-3"
                        >

                          <div className="flex items-start justify-between gap-2">

                            <div>
                              <p className="text-xs font-bold text-slate-900">
                                {item.tournament_name}
                              </p>

                              {item.team_name && (
                                <p className="text-[10px] text-slate-500 mt-0.5">
                                  {item.team_name}
                                </p>
                              )}
                            </div>

                            {item.year && (
                              <span className="text-[10px] font-mono text-slate-500">
                                {item.year}
                              </span>
                            )}

                          </div>

                          <div className="flex gap-3 mt-2 text-[10px] text-slate-600">
                            <span>
                              <b>{item.matches_played || 0}</b> matches
                            </span>

                            <span>
                              <b>{item.goals || 0}</b> goals
                            </span>

                            <span>
                              <b>{item.assists || 0}</b> assists
                            </span>
                          </div>

                        </div>
                      )
                    )}

                  </div>

                ) : (

                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-center">
                    <p className="text-xs font-semibold text-slate-700">
                      No tournament history yet
                    </p>

                    <p className="text-[10px] text-slate-500 mt-1">
                      Official match records will appear here after the
                      player's matches are recorded and verified.
                    </p>
                  </div>

                )}

              </div>

            </div>
          </div>
        </div>
      )}

    </div>
  );
};
