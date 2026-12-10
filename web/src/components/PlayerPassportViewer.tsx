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


  const filteredPlayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return playerSummaries;
    return playerSummaries.filter(
      (p) =>
        p.fullName.toLowerCase().includes(q) ||
        p.passportId.toLowerCase().includes(q) ||
        p.position.toLowerCase().includes(q) ||
        (p.nicknames || []).some((n) => n.toLowerCase().includes(q))
    );
  }, [playerSummaries, searchQuery]);

  const activePlayer =
    filteredPlayers.find((p) => p.passportId === selectedId) ||
    filteredPlayers[0] ||
    null;

  const copyPassportId = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedType('id');
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // Clipboard fallback ignored in restricted webviews
    }
  };

  const copyPassportLink = async (id: string) => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('passport', id);
      await navigator.clipboard.writeText(url.toString());
      setCopiedType('link');
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // Clipboard fallback ignored in restricted webviews
    }
  };

  const playerPhoto = activePlayer?.photoUrl || '/images/team-placeholder.jpg';

  return (
    <div className="max-w-lg mx-auto bg-white/95 backdrop-blur-sm border border-emerald-900/10 rounded-2xl overflow-hidden shadow-xs text-slate-900">
      <div className="bg-emerald-50/70 p-4 border-b border-slate-200/80 space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
            <IdCard className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 leading-tight">
              Player Passport
            </h2>
            <p className="text-xs text-slate-600">
              Identity, verified records &amp; participation history
            </p>
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search player name, ID, nickname, or position..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600"
          />
        </div>

        {filteredPlayers.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {filteredPlayers.map((p) => {
              const isSelected = activePlayer?.passportId === p.passportId;
              return (
                <button
                  key={p.passportId}
                  type="button"
                  onClick={() => setSelectedId(p.passportId)}
                  className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                    isSelected
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-emerald-50/60'
                  }`}
                >
                  {p.fullName}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {!activePlayer ? (
        <div className="p-6 text-center text-xs text-slate-600">
          No player passports found yet. Add a player on Squads to create one.
        </div>
      ) : (
        <div className="p-4 space-y-4">
          {/* Identity & Photo */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 space-y-3">
            <div className="flex items-start gap-3">
              <img
                src={playerPhoto}
                alt={activePlayer.fullName}
                className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-bold text-slate-900 truncate">
                    {activePlayer.fullName}
                  </h3>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                    {activePlayer.position}
                  </span>
                </div>
                <p className="text-xs font-mono text-emerald-800 mt-0.5 truncate">
                  {activePlayer.passportId}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">DOB: {activePlayer.dob}</p>
                {activePlayer.nicknames && activePlayer.nicknames.length > 0 && (
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    AKA: {activePlayer.nicknames.join(', ')}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 flex-wrap">
              {activePlayer.consentGranted ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-1 rounded-full">
                  <ShieldCheck className="w-3.5 h-3.5" /> Consent recorded
                </span>
              ) : (
                <span className="text-[11px] text-slate-500">Consent not flagged</span>
              )}

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => copyPassportId(activePlayer.passportId)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700"
                >
                  {copiedType === 'id' ? <Check className="w-3 h-3 text-emerald-700" /> : <Copy className="w-3 h-3" />}
                  {copiedType === 'id' ? 'Copied ID' : 'Copy ID'}
                </button>
                <button
                  type="button"
                  onClick={() => copyPassportLink(activePlayer.passportId)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700"
                >
                  {copiedType === 'link' ? <Check className="w-3 h-3 text-emerald-700" /> : <Link2 className="w-3 h-3" />}
                  {copiedType === 'link' ? 'Copied Link' : 'Share Link'}
                </button>
              </div>
            </div>
          </div>

          {/* Verified Match Statistics */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Match Statistics
              </h4>
              <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                Verified
              </span>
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
                  className="bg-white border border-slate-200/80 rounded-xl py-2.5 px-1"
                >
                  <p className="text-xl font-extrabold text-slate-900 tabular-nums">
                    {item.value}
                  </p>
                  <p className="text-[10px] font-bold tracking-wider text-slate-500">
                    {item.label}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Observer Assessment (Clearly Separated Subjective Notes) */}
          <div className="bg-slate-50/90 border border-slate-200/80 rounded-xl p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Pace &amp; Strength Notes
              </h4>
              <span className="text-[11px] font-semibold text-slate-700 bg-white border border-slate-200 px-2 py-0.5 rounded-full">
                Observer Assessment
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              Subjective scout/coach observations only — not measured telemetry.
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-white border border-slate-200/70 rounded-lg px-3 py-2 flex items-center justify-between">
                <span className="font-medium text-slate-700">Pace</span>
                <span className="text-slate-500">Not recorded</span>
              </div>
              <div className="bg-white border border-slate-200/70 rounded-lg px-3 py-2 flex items-center justify-between">
                <span className="font-medium text-slate-700">Strength</span>
                <span className="text-slate-500">Not recorded</span>
              </div>
            </div>
          </div>

          {/* Linked Squads */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-emerald-700" /> Squads ({activePlayer.linkedTeams.length})
            </h4>
            <div className="space-y-1.5">
              {activePlayer.linkedTeams.map((lt) => (
                <div
                  key={`${lt.teamId}_${lt.tournamentId}`}
                  className="bg-white border border-slate-200/80 rounded-xl px-3 py-2 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={lt.badgeUrl || '/images/team-placeholder.jpg'}
                      alt={lt.teamName}
                      className="w-7 h-7 rounded-lg object-cover border border-slate-200 shrink-0"
                    />
                    <span className="font-semibold text-slate-900 truncate">{lt.teamName}</span>
                  </div>
                  <span className="font-mono text-slate-600 shrink-0">
                    {lt.jersey ? `#${lt.jersey}` : ''} {lt.isCaptain ? '• (C)' : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Linked Tournaments */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-emerald-700" /> Tournaments ({activePlayer.linkedTournaments.length})
            </h4>
            <div className="space-y-1.5">
              {activePlayer.linkedTournaments.map((t) => (
                <div
                  key={t.tournamentId}
                  className="bg-white border border-slate-200/80 rounded-xl px-3 py-2 flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{t.name}</p>
                    <p className="text-[11px] text-slate-500">{t.location}</p>
                  </div>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                    {t.status.replace('_', ' ')}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Participation & Match Log */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-emerald-700" /> Participation Log ({activePlayer.matchHistory.length})
            </h4>
            {activePlayer.matchHistory.length === 0 ? (
              <p className="text-xs text-slate-500 bg-white border border-slate-200/80 rounded-xl px-3 py-2.5">
                No match participation logged yet.
              </p>
            ) : (
              <div className="space-y-1.5">
                {activePlayer.matchHistory.map((mh) => (
                  <div
                    key={mh.matchId}
                    className="bg-white border border-slate-200/80 rounded-xl px-3 py-2 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{mh.label}</p>
                      <p className="text-[11px] text-slate-500">
                        {mh.goals}G · {mh.assists}A · {mh.cards} Cards
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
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
