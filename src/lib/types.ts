export type Phase = "idle" | "scoring" | "closed" | "finished";
export type TeamStatus = "pending" | "approved" | "rejected";

export interface EventInfo {
  id: number;
  name: string;
  tagline: string;
  description: string;
  rules: string;
  venue: string;
  event_date: string | null;
  register_deadline: string | null;
  poster_url: string | null;
  poster_url_en: string | null;
  poster_url_my: string | null;
  prizes: string;
  contact: string;
  min_members: number;
  registration_open: boolean;
  show_board: boolean;
  act_minutes_min: number;
  act_minutes_max: number;
  mc_key: string;
}

export interface Criterion {
  id: string;
  sort: number;
  name: string;
  max_score: number;
  description: string;
}

export interface Judge {
  id: string;
  sort: number;
  name: string;
  title: string;
  photo_url: string | null;
  invite_code: string;
  line_user_id: string | null;
  line_name: string | null;
}

export interface Team {
  id: string;
  line_user_id: string;
  name: string;
  photo_url: string | null;
  bio: string;
  act_title: string;
  act_desc: string;
  act_translations?: Partial<Record<"th" | "en", { title?: string | null; description?: string | null }>>;
  member_count: number;
  members: string;
  lead_name: string;
  lead_phone: string;
  lead_line: string;
  department: string;
  status: TeamStatus;
  perform_order: number | null;
  created_at: string;
}

export interface Score {
  team_id: string;
  judge_id: string;
  criterion_id: string;
  value: number;
}

export interface Submission {
  team_id: string;
  judge_id: string;
  submitted_at: string;
}

export type Role = "user" | "admin";

/** Everyone who has opened the app through LINE. Judges are linked via judges.line_user_id. */
export interface Member {
  line_user_id: string;
  name: string;
  picture: string | null;
  role: Role;
  created_at: string;
  last_seen: string;
}

export interface StageState {
  id: number;
  current_team_id: string | null;
  phase: Phase;
  started_at: string | null;
  pulse: number;
  result_status?: "provisional" | "certified";
  reveal_step?: 0 | 1 | 2 | 3 | 4;
  certified_at?: string | null;
  history?: ResultAudit[];
}

export interface ResultAudit { step?: number; action: string; at: string; reason?: string; team_id?: string; judge_id?: string; old_scores?: Score[]; }

/** Public-safe team fields (no contact info). */
export type PublicTeam = Pick<
  Team,
  "id" | "name" | "photo_url" | "bio" | "act_title" | "act_desc" | "act_translations" | "member_count" | "department" | "perform_order"
>;

export interface RankRow {
  team: PublicTeam;
  /** Average of judges' totals, null when nobody has submitted. */
  score: number | null;
  /** Per-criterion average, keyed by criterion id. */
  byCriterion: Record<string, number>;
  submitted: number;
  rank: number | null;
}
