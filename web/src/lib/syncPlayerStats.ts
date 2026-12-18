import { doc, getDoc, updateDoc, increment } from 'firebase/firestore';
import { db } from './firebase';
import type { Match, Tournament } from '../../../shared/types';

export async function syncOfficialMatchToPassports(
  tournament: Tournament,
  match: Match
): Promise<void> {
  if (match.synced_to_passports) return;

  const eventsList = Array.isArray(match.events) ? match.events : [];
  const allPlayerIds = Array.from(
    new Set([
      ...(match.home_lineup_ids || []),
      ...(match.away_lineup_ids || []),
      ...eventsList.map((e) => e.player_id),
    ])
  ).filter(Boolean);

  for (const playerId of allPlayerIds) {
    const playerRef = doc(db, 'players', playerId);
    const snap = await getDoc(playerRef);
    if (!snap.exists()) continue;

    const goals = eventsList.filter((e) => e.player_id === playerId && e.type === 'GOAL').length;
    const assists = eventsList.filter((e) => e.player_id === playerId && e.type === 'ASSIST').length;
    const yellows = eventsList.filter((e) => e.player_id === playerId && e.type === 'YELLOW_CARD').length;
    const reds = eventsList.filter((e) => e.player_id === playerId && e.type === 'RED_CARD').length;

    const data = snap.data() || {};
    const history: any[] = Array.isArray(data.tournament_history)
      ? [...data.tournament_history]
      : [];
    const idx = history.findIndex((h) => h.tournament_id === tournament.id);

    if (idx >= 0) {
      history[idx] = {
        ...history[idx],
        matches_played: (history[idx].matches_played || 0) + 1,
        goals: (history[idx].goals || 0) + goals,
        assists: (history[idx].assists || 0) + assists,
        yellow_cards: (history[idx].yellow_cards || 0) + yellows,
        red_cards: (history[idx].red_cards || 0) + reds,
      };
    } else {
      history.push({
        tournament_id: tournament.id,
        tournament_name: tournament.name,
        year: new Date(tournament.start_datetime).getFullYear(),
        matches_played: 1,
        goals,
        assists,
        yellow_cards: yellows,
        red_cards: reds,
      });
    }

    await updateDoc(playerRef, {
      'career_stats.matches_played': increment(1),
      'career_stats.goals': increment(goals),
      'career_stats.assists': increment(assists),
      'career_stats.yellow_cards': increment(yellows),
      'career_stats.red_cards': increment(reds),
      tournament_history: history,
    });
  }

  await updateDoc(doc(db, 'matches', match.id), {
    synced_to_passports: true,
  });
}
