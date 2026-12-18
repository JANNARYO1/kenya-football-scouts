import React, { useEffect, useMemo, useState } from 'react';
import { Search, MapPin, ShieldCheck } from 'lucide-react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';

interface PlayerPassportDoc {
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
    year: number;
    matches_played: number;
    goals: number;
    assists: number;
  }>;
}

export const ScoutDirectory: React.FC = () => {
  const [players, setPlayers] = useState<PlayerPassportDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [positionFilter, setPositionFilter] = useState<string>('ALL');
  const [countyFilter, setCountyFilter] = useState<string>('ALL');
  const [onlyOfficialStats, setOnlyOfficialStats] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'players'),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as PlayerPassportDoc));
        setPlayers(list);
        setLoading(false);
      },
      () => {
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  const counties = useMemo(() => {
    const set = new Set<string>();
    players.forEach((p) => {
      if (p.county && p.county.trim()) {
        set.add(p.county.trim());
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [players]);

  const filteredPlayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return players.filter((p) => {
      if (p.consent_granted === false) return false;
      if (positionFilter !== 'ALL' && p.position !== positionFilter) return false;
      if (countyFilter !== 'ALL' && (p.county || '').toLowerCase() !== countyFilter.toLowerCase()) {
        return false;
      }

      const matchesCount =
        p.career_stats?.matches_played ?? p.career_stats?.appearances ?? 0;
      const goalsCount = p.career_stats?.goals ?? 0;
      const assistsCount = p.career_stats?.assists ?? 0;
      if (onlyOfficialStats && matchesCount + goalsCount + assistsCount === 0) {
        return false;
      }

      if (!q) return true;
      const clubText = [
        p.club_name || '',
        ...(Array.isArray(p.clubs) ? p.clubs : []),
      ]
        .join(' ')
        .toLowerCase();

      return (
        (p.full_name || '').toLowerCase().includes(q) ||
        (p.player_code || '').toLowerCase().includes(q) ||
        (p.county || '').toLowerCase().includes(q) ||
        clubText.includes(q)
      );
    });
  }, [players, searchQuery, positionFilter, countyFilter, onlyOfficialStats]);

  return (
    <div className="max-w-md mx-auto space-y-4">
      <div className="px-1">
        <h2 className="text-xl font-bold text-gray-900">Scout directory</h2>
        <p className="text-xs text-gray-500 mt-0.5">
          Search grassroots player passports by position and county
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search name, code, county or club..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full border border-gray-300 focus:border-[#0F9D58] focus:outline-none rounded-xl pl-9 pr-3 py-2 text-xs text-gray-900"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-medium text-gray-500 mb-1">Position</label>
            <select
              value={positionFilter}
              onChange={(e) => setPositionFilter(e.target.value)}
              className="w-full border border-gray-300 rounded-xl px-2.5 py-2 text-xs font-medium text-gray-900 bg-white"
            >
              <option value="ALL">All positions</option>
              <option value="GK">GK (Goalkeeper)</option>
              <option value="DEF">DEF (Defender)</option>
              <option value="MID">MID (Midfielder)</option>
              <option value="FWD">FWD (Forward)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-gray-500 mb-1">County</label>
            <select
              value={countyFilter}
              onChange={(e) => setCountyFilter(e.target.value)}
              className="w-full border border-gray-300 rounded-xl px-2.5 py-2 text-xs font-medium text-gray-900 bg-white"
            >
              <option value="ALL">All counties</option>
              {counties.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="flex items-center justify-between pt-1 text-xs text-gray-700">
          <span>Show only players with recorded match stats</span>
          <input
            type="checkbox"
            checked={onlyOfficialStats}
            onChange={(e) => setOnlyOfficialStats(e.target.checked)}
            className="accent-[#0F9D58]"
          />
        </label>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-4 text-xs text-gray-500">
          Loading player passports...
        </div>
      ) : filteredPlayers.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-4 text-xs text-gray-600">
          No matching player passports found. Try clearing a position or county filter.
        </div>
      ) : (
        <div className="space-y-2.5">
          <p className="text-[11px] font-medium text-gray-500 px-1">
            Showing {filteredPlayers.length} {filteredPlayers.length === 1 ? 'player' : 'players'}
          </p>

          {filteredPlayers.map((p) => {
            const matches = p.career_stats?.matches_played ?? p.career_stats?.appearances ?? 0;
            const goals = p.career_stats?.goals ?? 0;
            const assists = p.career_stats?.assists ?? 0;
            const clubLabel =
              p.club_name || (Array.isArray(p.clubs) && p.clubs.length > 0 ? p.clubs[0] : 'Grassroots squad');

            return (
              <div
                key={p.id}
                className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-gray-900">{p.full_name || 'Unnamed Player'}</h3>
                      {p.position && (
                        <span className="text-[10px] font-bold bg-emerald-50 text-[#0F9D58] border border-emerald-200 px-2 py-0.5 rounded-full">
                          {p.position}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">{clubLabel}</p>
                  </div>
                  {p.player_code && (
                    <span className="text-[11px] font-mono text-gray-600 bg-gray-100 px-2 py-0.5 rounded-md shrink-0">
                      {p.player_code}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 text-[11px] text-gray-600">
                  {p.county && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-gray-400" /> {p.county}
                    </span>
                  )}
                  {p.preferred_foot && <span>Foot: {p.preferred_foot}</span>}
                  {p.dob && <span>DOB: {p.dob}</span>}
                  {p.consent_granted && (
                    <span className="inline-flex items-center gap-1 text-[#0F9D58] font-medium">
                      <ShieldCheck className="w-3 h-3" /> Consented
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-gray-100 text-center text-xs">
                  <div className="bg-gray-50 rounded-xl py-1.5">
                    <p className="font-bold text-gray-900">{matches}</p>
                    <p className="text-[11px] text-gray-500">Matches</p>
                  </div>
                  <div className="bg-gray-50 rounded-xl py-1.5">
                    <p className="font-bold text-gray-900">{goals}</p>
                    <p className="text-[11px] text-gray-500">Goals</p>
                  </div>
                  <div className="bg-gray-50 rounded-xl py-1.5">
                    <p className="font-bold text-gray-900">{assists}</p>
                    <p className="text-[11px] text-gray-500">Assists</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
