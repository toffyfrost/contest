import type { PublicTeam, RankRow, Criterion, Judge, Score, Submission, Team, ResultAudit, StageState, EventInfo } from "./types";

export type Snapshot = { teams: Team[]; criteria: Criterion[]; scores: Score[]; submissions: Submission[] };
export type ResultState = { snapshot: Snapshot | null; history: ResultAudit[]; step: number };
export type ResultCommand = { action: string; teamId?: string; judgeId?: string; reason?: string; step?: number };

export function changeLocalResults(db: {
  stage_state: StageState[]; events: EventInfo[]; result_state: ResultState[]; judges: Judge[];
} & Snapshot, command: ResultCommand) {
  const stage = db.stage_state[0];
  const state = db.result_state[0];
  const { action, teamId, judgeId, reason, step } = command;
  const at = new Date().toISOString();
  const audit: ResultAudit = { action, at };
  if (action === "certifyResults") {
    if (state.snapshot) throw Error("รับรองผลแล้ว");
    const teams = db.teams.filter(t => t.status === "approved");
    const sheets = new Set(db.submissions.map(s => s.team_id + "/" + s.judge_id));
    const marks = new Map(db.scores.map(s => [s.team_id + "/" + s.judge_id + "/" + s.criterion_id, s.value]));
    if (!teams.length || !db.judges.length || !db.criteria.length) throw Error("ต้องมีทีม กรรมการ และเกณฑ์");
    for (const team of teams) for (const judge of db.judges) {
      const key = team.id + "/" + judge.id;
      if (!sheets.has(key) || db.criteria.some(c => {
        const v = marks.get(key + "/" + c.id);
        return v == null || !Number.isFinite(v) || v < 0 || v > c.max_score;
      })) throw Error("คะแนนไม่ครบหรือไม่ถูกต้อง");
    }
    state.snapshot = structuredClone({ teams, criteria: db.criteria, scores: db.scores, submissions: db.submissions });
    Object.assign(stage, { phase: "finished", current_team_id: null, started_at: null, certified_at: at });
  } else if (action === "revealResults") {
    if (!state.snapshot || step == null || !Number.isInteger(step) || step !== state.step + 1 || step > 4) throw Error("ยังไม่ได้รับรองผลหรือขั้นประกาศไม่ถูกต้อง");
    audit.step = step;
  } else if (action === "reopenSubmission") {
    const match = (s: Submission | Score) => s.team_id === teamId && s.judge_id === judgeId;
    if (!reason?.trim() || !db.submissions.some(match)) throw Error("กรุณาระบุเหตุผลและใบคะแนนที่ส่งแล้ว");
    Object.assign(audit, { team_id: teamId, judge_id: judgeId, reason, old_scores: structuredClone(db.scores.filter(match)) });
    db.submissions = db.submissions.filter(s => !match(s));
    state.snapshot = null;
    Object.assign(stage, { phase: "scoring", current_team_id: teamId, started_at: at, certified_at: null });
  } else if (action === "resetEvent" || action === "wipeAll") {
    state.snapshot = null;
    db.scores = [];
    db.submissions = [];
    if (action === "wipeAll") db.teams = [];
    Object.assign(stage, { phase: "idle", current_team_id: null, started_at: null, certified_at: null });
  } else throw Error("unknown action");
  state.history.unshift(audit);
  state.step = action === "revealResults" ? step! : 0;
  db.events[0].show_board = state.step > 0;
  Object.assign(stage, { result_status: state.snapshot ? "certified" : "provisional", reveal_step: state.step, pulse: stage.pulse + 1 });
}

export function visibleRows(rows: RankRow[], step: number) {
  if (step === 4) return rows;
  if (![1, 2, 3].includes(step)) return null;
  return rows.filter(r => r.rank !== null && r.rank <= 3 && r.rank >= 4 - step);
}

export function publicTeam(t: Team): PublicTeam {
  const { id, name, photo_url, bio, act_title, act_desc, member_count, department, perform_order } = t;
  return { id, name, photo_url, bio, act_title, act_desc, member_count, department, perform_order };
}

/**
 * Final score = average of judges' totals over judges who submitted.
 * Ties break on criterion #1 (sort order 1), then criterion #2, ...
 */
export function rank(teams: Team[], criteria: Criterion[], scores: Score[], subs: Submission[]): RankRow[] {
  const rows: RankRow[] = teams.map((t) => {
    const done = subs.filter((s) => s.team_id === t.id).map((s) => s.judge_id);
    const mine = scores.filter((s) => s.team_id === t.id && done.includes(s.judge_id));
    const byCriterion: Record<string, number> = {};
    let total = 0;
    for (const c of criteria) {
      const vals = mine.filter((s) => s.criterion_id === c.id).map((s) => Number(s.value));
      const sum = vals.reduce((a, b) => a + b, 0);
      total += sum;
      byCriterion[c.id] = done.length ? sum / done.length : 0;
    }
    const score = done.length ? total / done.length : null;
    return { team: publicTeam(t), score, byCriterion, submitted: done.length, rank: null };
  });
  const cmp = (a: RankRow, b: RankRow) => {
    if ((b.score ?? -1) !== (a.score ?? -1)) return (b.score ?? -1) - (a.score ?? -1);
    for (const c of criteria) {
      const d = (b.byCriterion[c.id] ?? 0) - (a.byCriterion[c.id] ?? 0);
      if (d) return d;
    }
    return (a.team.perform_order ?? 0) - (b.team.perform_order ?? 0);
  };
  rows.sort(cmp);
  let r = 0;
  rows.forEach((row, i) => {
    if (row.score === null) return;
    if (i === 0 || cmp(rows[i - 1], row) !== 0) r = i + 1;
    row.rank = r;
  });
  return rows;
}

