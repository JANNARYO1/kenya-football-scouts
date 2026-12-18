export type TournamentStatus = 'Draft' | 'Registration_Open' | 'Live' | 'Completed';

export type MatchStatus =
  | 'Scheduled'
  | 'Pending'
  | 'Disputed'
  | 'Official';

export interface Tournament {
  id: string;
  name: string;
  location: string;
  start_datetime: string;
  max_teams: number;
  official_ids: string[];
  status: TournamentStatus;
  created_at: string;
}

export interface ClubOfficial {
  full_name: string;
  role: 'Head Coach' | 'Assistant Coach' | 'Team Manager' | 'Medic';
  phone_number: string;
  photo_url?: string;
}

export interface SquadPlayer {
  player_id: string;
  passport_id?: string;
  photo_url?: string;
  full_name: string;
  nickname?: string;
  dob: string;
  position: 'GK' | 'DEF' | 'MID' | 'FWD';
  jersey_number: number;
  is_captain: boolean;
  consent_granted: boolean;
}

export interface PlayerPassport {
  id: string;
  full_name: string;
  nicknames?: string[];
  photo_url?: string;
  normalized_key: string;
  dob: string;
  primary_position: SquadPlayer['position'];
  consent_granted: boolean;
  team_ids: string[];
  tournament_ids: string[];
  created_at: string;
  updated_at: string;
}

export interface RefereeProfile {
  uid: string;
  full_name: string;
  photo_url?: string;
  phone_number: string;
  county_or_ward: string;
  certification_level: 'FKF National' | 'County' | 'Sub-County' | 'Grassroots';
  created_at: string;
  updated_at: string;
}

export interface TournamentTeam {
  photo_url?: string;
  id: string;
  tournament_id: string;
  team_name: string;
  badge_url?: string;
  is_registered_club: boolean;
  authorized_official_ids: string[];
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
  home_lineup_ids: string[];
  away_lineup_ids: string[];
  events: MatchEvent[];
  status: MatchStatus;
  submitted_by_uid?: string;
  submitted_by_role?: 'tournament_official' | 'team_official' | 'referee';
  verified_by_uid?: string;
  confirm_count: number;
  dispute_count: number;
}

export type PassportRole = 'player' | 'referee' | 'team';

export interface UserPassport {
  uid: string;
  role: PassportRole;
  passport_code: string; // e.g. KFS-P-8492
  display_name: string;  // Player full name, Referee full name, or Team/Club name
  county_ward: string;   // e.g. Likoni, Mombasa
  phone_number?: string;
  consent_granted: boolean;
  created_at: string;
  updated_at?: string;

  // Player-specific fields
  dob?: string;
  position?: 'GK' | 'DEF' | 'MID' | 'FWD';
  preferred_foot?: 'Left' | 'Right' | 'Both';
  current_team?: string;

  // Referee-specific fields
  fkf_badge_level?: 'Grassroots / Uncertified' | 'County' | 'National' | 'FIFA';
  years_experience?: number;

  // Team-specific fields
  is_registered_club?: boolean;
  home_ground?: string;
  primary_color?: string;
  contact_official_name?: string;
}

export interface TournamentJoinRequest {
  id?: string;
  tournament_id: string;
  team_passport_uid: string;
  team_name: string;
  requested_by_uid: string;
  contact_official_name: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  created_at: string;
}
