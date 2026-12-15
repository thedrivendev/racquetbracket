export type Role = "player" | "admin" | "super_admin";
export type Gender = "male" | "female";
export type MatchFormat = "singles" | "doubles";
export type RandomizerMode = "random" | "combo" | "mixed";
export type RosterStatus = "pending" | "confirmed";
export type AssignmentStatus = "none" | "draft" | "confirmed";

export type Profile = { id: string; email: string | null; phone: string | null; full_name: string | null; role: Role };

export type Player = {
  id: string;
  name: string;
  phone: string;
  /** Optional. Present once migration 20261216000000_player_email has run. */
  email?: string | null;
  gender: Gender;
  ntrp: number;
  created_by: string;
  created_at: string;
};

export type Bracket = {
  id: string;
  name: string;
  format: MatchFormat;
  num_courts: number;
  event_at: string | null;
  location: string | null;
  notes: string | null;
  mode: RandomizerMode;
  assignment_status: AssignmentStatus;
  assignments_confirmed_at: string | null;
  randomizer_warnings: string[];
  /** court_labels[n - 1] names court n; blank means "Court n". Present once migration 20261216000300 has run. */
  court_labels?: string[];
  created_by: string;
  created_at: string;
};

export type CourtRow = {
  court_number: number;
  team: 1 | 2;
  player_id: string;
  name: string;
  ntrp: number;
  /** Present once migration 20261215000100_courts_gender has run. */
  gender?: Gender;
  is_me: boolean;
};
export type RosterRow = { player_id: string; name: string; ntrp: number; status: RosterStatus; is_me: boolean };

export const NTRP_LEVELS = [1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0, 6.5, 7.0];
export const GENDERS: { value: Gender; label: string }[] = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
];
