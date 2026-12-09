import React from 'react';
import { Trophy } from 'lucide-react';
import type { Tournament, TournamentTeam, Match } from '../../../shared/types';

interface Props {
  tournament: Tournament;
  teams: TournamentTeam[];
  matches: Match[];
}

interface StandingRow {
  teamId: string;
  teamName: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
}

export const TournamentStandings: React.FC<Props> = ({ tournament, teams, matches }) => {
  const tableMap = new Map<string, StandingRow>();

  teams.forEach((tm) => {
    tableMap.set(tm.id, {
      teamId: tm.id,
      teamName: tm.team_name,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      gf: 0,
      ga: 0,
      gd: 0,
      points: 0,
    });
  });

  const officialMatches = matches.filter((m) => m.status === 'Official');

  officialMatches.forEach((m) => {
    const home = tableMap.get(m.home_team_id);
    const away = tableMap.get(m.away_team_id);
    if (!home || !away) return;

    const hs = Number(m.home_score) || 0;
    const as = Number(m.away_score) || 0;

    home.played += 1;
    away.played += 1;
    home.gf += hs;
    home.ga += as;
    away.gf += as;
    away.ga += hs;

    if (hs > as) {
      home.won += 1;
      home.points += 3;
      away.lost += 1;
    } else if (as > hs) {
      away.won += 1;
      away.points += 3;
      home.lost += 1;
    } else {
      home.drawn += 1;
      away.drawn += 1;
      home.points += 1;
      away.points += 1;
    }

    home.gd = home.gf - home.ga;
    away.gd = away.gf - away.ga;
  });

  const standings = Array.from(tableMap.values()).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.gd !== a.gd) return b.gd - a.gd;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return a.teamName.localeCompare(b.teamName);
  });

  return (
    <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-[#0F9D58]" />
          <h3 className="text-sm font-bold text-gray-900">{tournament.name} table</h3>
        </div>
        <span className="text-[11px] font-medium text-gray-500">
          {officialMatches.length} official {officialMatches.length === 1 ? 'match' : 'matches'}
        </span>
      </div>

      {standings.length === 0 ? (
        <p className="text-xs text-gray-500">No teams registered in this tournament yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-200 text-[11px] text-gray-500">
                <th className="py-2 pr-2">#</th>
                <th className="py-2 pr-2">Team</th>
                <th className="py-2 px-1.5 text-center">MP</th>
                <th className="py-2 px-1.5 text-center">W</th>
                <th className="py-2 px-1.5 text-center">D</th>
                <th className="py-2 px-1.5 text-center">L</th>
                <th className="py-2 px-1.5 text-center">GD</th>
                <th className="py-2 pl-1.5 text-center font-bold text-gray-900">PTS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {standings.map((row, idx) => (
                <tr key={row.teamId}>
                  <td className="py-2 pr-2 font-semibold text-gray-500">{idx + 1}</td>
                  <td className="py-2 pr-2 font-semibold text-gray-900 truncate max-w-[130px]">
                    {row.teamName}
                  </td>
                  <td className="py-2 px-1.5 text-center text-gray-700">{row.played}</td>
                  <td className="py-2 px-1.5 text-center text-gray-700">{row.won}</td>
                  <td className="py-2 px-1.5 text-center text-gray-700">{row.drawn}</td>
                  <td className="py-2 px-1.5 text-center text-gray-700">{row.lost}</td>
                  <td className="py-2 px-1.5 text-center text-gray-700">
                    {row.gd > 0 ? `+${row.gd}` : row.gd}
                  </td>
                  <td className="py-2 pl-1.5 text-center font-bold text-[#0F9D58]">{row.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
