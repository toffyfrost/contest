import "server-only";
import { one, select } from "./db";
import type { Criterion, EventInfo, Judge, PublicTeam, RankRow, Score, StageState, Submission, Team } from "./types";

export const byOrder = (a: Team, b: Team) =>
  (a.perform_order ?? 9999) - (b.perform_order ?? 9999) || a.created_at.localeCompare(b.created_at);

export function publicTeam(t: Team): PublicTeam {
  const { id, name, photo_url, bio, act_title, act_desc, member_count, department, perform_order } = t;
  return { id, name, photo_url, bio, act_title, act_desc, member_count, department, perform_order };
}

export function publicJudge(j: Judge) {
  return { id: j.id, sort: j.sort, name: j.name, title: j.title, photo_url: j.photo_url, bound: Boolean(j.line_user_id) };
}

export async function getEvent() {
  return (await one<EventInfo>("events", { id: 1 }))!;
}
export async function getStage() {
  return (await one<StageState>("stage_state", { id: 1 }))!;
}
export async function getCriteria() {
  return (await select<Criterion>("criteria")).sort((a, b) => a.sort - b.sort);
}
export async function getJudges() {
  return (await select<Judge>("judges")).sort((a, b) => a.sort - b.sort);
}
export async function getLineup() {
  return (await select<Team>("teams", { status: "approved" })).sort(byOrder);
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
    for (const c of criteria) {
      const vals = mine.filter((s) => s.criterion_id === c.id).map((s) => Number(s.value));
      byCriterion[c.id] = done.length ? vals.reduce((a, b) => a + b, 0) / done.length : 0;
    }
    const score = done.length ? Object.values(byCriterion).reduce((a, b) => a + b, 0) : null;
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

export async function board() {
  const [teams, criteria, scores, subs] = await Promise.all([
    getLineup(),
    getCriteria(),
    select<Score>("scores"),
    select<Submission>("submissions"),
  ]);
  return { rows: rank(teams, criteria, scores, subs), criteria };
}

export const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "cache-control": "no-store" } });
export const fail = (message: string, status = 400) => json({ error: message }, status);
