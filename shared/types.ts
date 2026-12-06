export type TournamentStatus = 'Draft' | 'Registration_Open' | 'Live' | 'Completed';

export type MatchStatus =
  | 'Scheduled'
  | 'Pending'    // Submitted by Referee or Team Official
  | 'Disputed'   // Flagged by fans; shows "Disputed" badge until verified
  | 'Official';  // Submitted or verified by a Tournament Official

export interface Tournament {
  id: string;
  name: string;
  location: string;
  start_datetime: string; // Locks team count, team names & rosters once reached
  max_teams: number;
  official_ids: string[]; // Max 3 UIDs (Creator + up to 2 emergency backups)
  status: TournamentStatus;
  created_at: string;
}

export interface ClubOfficial {
  full_name: string;
  role: 'Head Coach' | 'Assistant Coach' | 'Team Manager' | 'Medic';
  phone_number: string;
}

export interface SquadPlayer {
  player_id: string;
  full_name: string;
  dob: string;
  position: 'GK' | 'DEF' | 'MID' | 'FWD';
  jersey_number: number;
  is_captain: boolean;
  consent_granted: boolean; // Kenya Data Protection Act compliance
}

export interface TournamentTeam {
  id: string;
  tournament_id: string;
  team_name: string;
  is_registered_club: boolean; // False for indigenous / ad-hoc squads
  authorized_official_ids: string[]; // Only these UIDs can add/edit staff & players
  staff: ClubOfficial[];
  roster: SquadPlayer[];
}

export interface MatchEvent {
  minute: number;
  type: 'GOAL' | 'ASSIST' | 'YELLOW_CARD' | 'RED_CARD';
  player_id: string;
  team_id: string;
}

export interface Match {
  id: string;
  tournament_id: string;
  home_team_id: string;
  away_team_id: string;
  referee_id?: string;
  home_score: number;
  away_score: number;
  home_lineup_ids: string[]; // Filtered strictly from home team's locked roster
  away_lineup_ids: string[]; // Filtered strictly from away team's locked roster
  events: MatchEvent[];
  status: MatchStatus;
  submitted_by_uid?: string;
  submitted_by_role?: 'tournament_official' | 'team_official' | 'referee';
  verified_by_uid?: string;
  confirm_count: number;
  dispute_count: number;
}
