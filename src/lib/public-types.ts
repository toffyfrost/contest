import type { Criterion, EventInfo, PublicTeam, RankRow, StageState } from "./types";

export interface PublicJudge {
  id: string;
  sort: number;
  name: string;
  title: string;
  photo_url: string | null;
  bound: boolean;
}

export interface PublicData {
  event: Omit<EventInfo, "mc_key">;
  stage: StageState;
  lineup: (PublicTeam & { members?: string })[];
  judges: PublicJudge[];
  criteria: Criterion[];
  mc: boolean;
  rows: RankRow[] | null;
  submissions: { team_id: string; judge_id: string }[] | null;
}
