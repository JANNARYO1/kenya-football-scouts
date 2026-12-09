import React, { useEffect, useMemo, useState } from 'react';
import { IdCard, Search, ShieldCheck, Trophy, Users, Activity, Copy, Link2, Check } from 'lucide-react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { buildPassportKey } from '../lib/playerPassport';
import type {
  Tournament,
  TournamentTeam,
  Match,
  PlayerPassport,
  SquadPlayer,
} from '../../../shared/types';

interface Props {
  tournaments: Tournament[];
  teams: TournamentTeam[];
  matches: Match[];
}

interface PlayerSummary {
  passportId: string;
  fullName: string;
  nicknames: string[];
  photoUrl?: string;
  dob: string;
  position: SquadPlayer['position'];
  consentGranted: boolean;
  linkedTeams: { teamId: string; teamName: string; badgeUrl?: string; tournamentId: string; jersey?: number; isCaptain?: boolean }[];
  linkedTournaments: { tournamentId: string; name: string; location: string; status: string }[];
  stats: {
    appearances: number;
    goals: number;
    assists: number;
    yellowCards: number;
    redCards: number;
  };
  matchHistory: {
    matchId: string;
    label: string;
    status: Match['status'];
    goals: number;
    assists: number;
    cards: number;
  }[];
}

export const PlayerPassportViewer: React.FC<Props> = ({ tournaments, teams, matches }) => {
  const [passports, setPassports] = useState<PlayerPassport[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('passport') || '';
  });
  const [copiedType, setCopiedType] = useState<'id' | 'link' | null>(null);

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'player_passports'),
      (snap) => {
        const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() } as PlayerPassport));
        setPassports(docs);
      },
      () => {}
    );
    return () => unsub();
  }, []);

  const playerSummaries = useMemo<PlayerSummary[]>(() => {
    const map = new Map<string, PlayerSummary>();

    const ensureEntry = (
      passportId: string,
      fullName: string,
      nicknames: string[],
      dob: string,
      position: SquadPlayer['position'],
      consentGranted: boolean,
      photoUrl?: string
    ): PlayerSummary => {
      const existing = map.get(passportId);
      if (existing) {
        if (photoUrl && !existing.photoUrl) existing.photoUrl = photoUrl;
        for (const n of nicknames) {
          if (n && !existing.nicknames.includes(n)) existing.nicknames.push(n);
        }
        return existing;
      }
      const created: PlayerSummary = {
        passportId,
        fullName,
        nicknames: [...nicknames],
        photoUrl,
        dob,
        position,
        consentGranted,
        linkedTeams: [],
        linkedTournaments: [],
        stats: { appearances: 0, goals: 0, assists: 0, yellowCards: 0, redCards: 0 },
        matchHistory: [],
      };
      map.set(passportId, created);
      return created;
    };

    for (const p of passports) {
      ensureEntry(
        p.id,
        p.full_name,
        p.nicknames || [],
        p.dob,
        p.primary_position,
        p.consent_granted,
        p.photo_url
      );
    }

    const playerIdToPassportKey = new Map<string, string>();

    for (const team of teams) {
      const tournament = tournaments.find((t) => t.id === team.tournament_id);
      for (const sp of team.roster || []) {
        const passportId = sp.passport_id || `passport_${buildPassportKey(sp.full_name, sp.dob)}`;
        playerIdToPassportKey.set(sp.player_id, passportId);
        const entry = ensureEntry(
          passportId,
          sp.full_name,
          sp.nickname ? [sp.nickname] : [],
          sp.dob,
          sp.position,
          sp.consent_granted,
          sp.photo_url
        );
        if (!entry.linkedTeams.some((lt) => lt.teamId === team.id)) {
          entry.linkedTeams.push({
            teamId: team.id,
            teamName: team.team_name,
            badgeUrl: team.badge_url,
            tournamentId: team.tournament_id,
            jersey: sp.jersey_number,
            isCaptain: sp.is_captain,
          });
        }
        if (tournament && !entry.linkedTournaments.some((tt) => tt.tournamentId === tournament.id)) {
          entry.linkedTournaments.push({
            tournamentId: tournament.id,
            name: tournament.name,
            location: tournament.location,
            status: tournament.status,
          });
        }
      }
    }

    for (const m of matches) {
      const homeName = teams.find((t) => t.id === m.home_team_id)?.team_name || m.home_team_id;
      const awayName = teams.find((t) => t.id === m.away_team_id)?.team_name || m.away_team_id;
      const label = `${homeName} ${m.home_score}–${m.away_score} ${awayName}`;

      const lineups = [...(m.home_lineup_ids || []), ...(m.away_lineup_ids || [])];
      const matchEvents = m.events || [];

      for (const entry of map.values()) {
        const matchedPlayerIds = Array.from(playerIdToPassportKey.entries())
          .filter(([, pId]) => pId === entry.passportId)
          .map(([plrId]) => plrId);

        const appeared = matchedPlayerIds.some((id) => lineups.includes(id));
        const pEvents = matchEvents.filter((ev) => matchedPlayerIds.includes(ev.player_id));
        const goals = pEvents.filter((ev) => ev.type === 'GOAL').length;
        const assists = pEvents.filter((ev) => ev.type === 'ASSIST').length;
        const yellows = pEvents.filter((ev) => ev.type === 'YELLOW_CARD').length;
        const reds = pEvents.filter((ev) => ev.type === 'RED_CARD').length;

        if (appeared || pEvents.length > 0) {
          if (appeared) entry.stats.appearances += 1;
          entry.stats.goals += goals;
          entry.stats.assists += assists;
          entry.stats.yellowCards += yellows;
          entry.stats.redCards += reds;
          entry.matchHistory.push({
            matchId: m.id,
            label,
            status: m.status,
            goals,
            assists,
            cards: yellows + reds,
          });
        }
      }
    }

    return Array.from(map.values());
  }, [passports, teams, tournaments, matches]);

  const filteredPlayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return playerSummaries;
    return playerSummaries.filter(
      (p) =>
        p.fullName.toLowerCase().includes(q) ||
        p.nicknames.some((n) => n.toLowerCase().includes(q)) ||
        p.passportId.toLowerCase().includes(q) ||
        p.position.toLowerCase().includes(q)
    );
  }, [playerSummaries, searchQuery]);

  const activePlayer =
    filteredPlayers.find((p) => p.passportId === selectedId) ||
    filteredPlayers[0] ||
    null;

  const copyToClipboard = async (value: string, type: 'id' | 'link') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = value;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2000);
    }
  };

  const handleCopyId = () => {
    if (!activePlayer) return;
    copyToClipboard(activePlayer.passportId, 'id');
  };

  const handleCopyLink = () => {
    if (!activePlayer || typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.set('passport', activePlayer.passportId);
    window.history.replaceState({}, '', url.toString());
    copyToClipboard(url.toString(), 'link');
  };

  return (
    <div className="max-w-lg mx-auto bg-black border border-white/20 rounded-2xl overflow-hidden text-white">
      <div className="bg-black p-4 border-b border-white/15">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center">
            <IdCard className="w-5 h-5 text-black" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold uppercase text-white leading-tight">
              Player Scouting Passport
            </h2>
            <p className="text-[11px] uppercase tracking-wider text-white/65">
              Linked Squads, Tournaments & Verified Match Stats
            </p>
          </div>
        </div>

        <div className="mt-3 relative">
          <Search className="w-4 h-4 text-black/60 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search name, nickname, passport ID, or position..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white border border-black rounded-xl pl-9 pr-3 py-2 text-xs text-black placeholder:text-black/50"
          />
        </div>

        {filteredPlayers.length > 0 && (
          <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1">
            {filteredPlayers.map((p) => {
              const isSelected = activePlayer?.passportId === p.passportId;
              return (
                <button
                  key={p.passportId}
                  type="button"
                  onClick={() => setSelectedId(p.passportId)}
                  className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                    isSelected
                      ? 'bg-emerald-500 text-black border-emerald-500'
                      : 'bg-black text-white border-white/25 hover:border-emerald-400'
                  }`}
                >
                  {p.fullName}
                  {p.nicknames[0] ? ` "${p.nicknames[0]}"` : ''}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {!activePlayer ? (
        <div className="p-6 text-center text-xs text-white/65">
          No player passports found matching "{searchQuery}".
        </div>
      ) : (
        <div className="p-4 space-y-4">
          <div className="bg-white border border-black rounded-xl p-3.5 space-y-3 text-black">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                {activePlayer.photoUrl ? (
                  <img
                    src={activePlayer.photoUrl}
                    alt={activePlayer.fullName}
                    className="w-14 h-14 rounded-full object-cover border border-black shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-black text-emerald-400 font-bold text-lg flex items-center justify-center shrink-0">
                    {activePlayer.fullName.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-lg font-extrabold uppercase text-black">
                      {activePlayer.fullName}
                    </h3>
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-emerald-500 text-black">
                      {activePlayer.position}
                    </span>
                  </div>
                  {activePlayer.nicknames.length > 0 && (
                    <p className="text-xs font-semibold text-emerald-700 mt-0.5">
                      AKA: {activePlayer.nicknames.map((n) => `"${n}"`).join(', ')}
                    </p>
                  )}
                  <p className="text-[11px] font-mono text-black mt-0.5 truncate">
                    {activePlayer.passportId}
                  </p>
                  <p className="text-[11px] text-black/65 mt-1">DOB: {activePlayer.dob}</p>
                </div>
              </div>

              {activePlayer.consentGranted && (
                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase bg-emerald-50 text-emerald-800 border border-emerald-600 px-2.5 py-1 rounded-full shrink-0">
                  <ShieldCheck className="w-3 h-3" /> ODPC Consent
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-black/15">
              <button
                type="button"
                onClick={handleCopyId}
                className="flex items-center justify-center gap-1.5 bg-black hover:bg-black/85 text-white py-2 px-3 rounded-lg text-[11px] font-bold uppercase tracking-wider transition"
              >
                {copiedType === 'id' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" /> ID Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-emerald-400" /> Copy Passport ID
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleCopyLink}
                className="flex items-center justify-center gap-1.5 bg-white hover:bg-emerald-50 border border-black text-black py-2 px-3 rounded-lg text-[11px] font-bold uppercase tracking-wider transition"
              >
                {copiedType === 'link' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" /> Link Copied
                  </>
                ) : (
                  <>
                    <Link2 className="w-3.5 h-3.5 text-emerald-600" /> Copy Direct Link
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-1.5 text-center">
            {[
              { label: 'APPS', value: activePlayer.stats.appearances },
              { label: 'GOALS', value: activePlayer.stats.goals },
              { label: 'ASSISTS', value: activePlayer.stats.assists },
              { label: 'YC', value: activePlayer.stats.yellowCards },
              { label: 'RC', value: activePlayer.stats.redCards },
            ].map((item) => (
              <div
                key={item.label}
                className="bg-white border border-black rounded-xl py-2.5 px-1 text-black"
              >
                <p className="font-display text-2xl font-extrabold text-black tabular-nums">
                  {item.value}
                </p>
                <p className="text-[9px] font-extrabold tracking-wider text-black/65">
                  {item.label}
                </p>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-white flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-emerald-400" /> Linked Squads ({activePlayer.linkedTeams.length})
            </h4>
            <div className="space-y-1.5">
              {activePlayer.linkedTeams.map((lt) => (
                <div
                  key={`${lt.teamId}_${lt.tournamentId}`}
                  className="bg-white border border-black rounded-xl px-3 py-2 flex items-center justify-between text-xs text-black"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {lt.badgeUrl && (
                      <img
                        src={lt.badgeUrl}
                        alt={lt.teamName}
                        className="w-6 h-6 rounded object-cover border border-black shrink-0"
                      />
                    )}
                    <span className="font-bold text-black truncate">{lt.teamName}</span>
                  </div>
                  <span className="font-mono text-black/75 shrink-0">
                    {lt.jersey ? `#${lt.jersey}` : ''} {lt.isCaptain ? '• (C)' : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-white flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-emerald-400" /> Linked Tournaments ({activePlayer.linkedTournaments.length})
            </h4>
            <div className="space-y-1.5">
              {activePlayer.linkedTournaments.map((t) => (
                <div
                  key={t.tournamentId}
                  className="bg-white border border-black rounded-xl px-3 py-2 flex items-center justify-between text-xs text-black"
                >
                  <div>
                    <p className="font-bold text-black">{t.name}</p>
                    <p className="text-[10px] text-black/65">{t.location}</p>
                  </div>
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-emerald-50 border border-emerald-600 text-black">
                    {t.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-white flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-emerald-400" /> Match Log ({activePlayer.matchHistory.length})
            </h4>
            {activePlayer.matchHistory.length === 0 ? (
              <p className="text-xs text-black bg-white border border-black rounded-xl px-3 py-2.5">
                No logged match appearances or events yet.
              </p>
            ) : (
              <div className="space-y-1.5">
                {activePlayer.matchHistory.map((mh) => (
                  <div
                    key={mh.matchId}
                    className="bg-white border border-black rounded-xl px-3 py-2 flex items-center justify-between text-xs text-black"
                  >
                    <div>
                      <p className="font-bold text-black">{mh.label}</p>
                      <p className="text-[10px] text-black/65">
                        {mh.goals}G · {mh.assists}A · {mh.cards} Cards
                      </p>
                    </div>
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-emerald-50 border border-emerald-600 text-black">
                      {mh.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
