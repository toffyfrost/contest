import { rank } from "./results";
export { rank, publicTeam } from "./results";
import "server-only";
import { one, select } from "./db";
import type { Criterion, EventInfo, Judge, Score, StageState, Submission, Team } from "./types";

export const byOrder = (a: Team, b: Team) =>
  (a.perform_order ?? 9999) - (b.perform_order ?? 9999) || a.created_at.localeCompare(b.created_at);

export function publicJudge(j: Judge) {
  return { id: j.id, sort: j.sort, name: j.name, title: j.title, photo_url: j.photo_url, bound: Boolean(j.line_user_id) };
}

export async function getEvent() {
  return (await one<EventInfo>("events", { id: 1 }))!;
}
export async function getStage() {
  return { result_status: "provisional" as const, reveal_step: 0 as const, ...(await one<StageState>("stage_state", { id: 1 }))! };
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

export async function board() {
  const state = await one<import("./results").ResultState>("result_state", { id: 1 });
  if (state?.snapshot) {
    const { teams, criteria, scores, submissions } = state.snapshot;
    criteria.sort((a,b) => a.sort - b.sort);
    return { rows: rank(teams.sort(byOrder), criteria, scores, submissions), criteria, step: state.step, history: state.history };
  }
  const [teams, criteria, scores, subs] = await Promise.all([
    getLineup(),
    getCriteria(),
    select<Score>("scores"),
    select<Submission>("submissions"),
  ]);
  return { rows: rank(teams, criteria, scores, subs), criteria, step: 0, history: state?.history ?? [] };
}

export const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "cache-control": "no-store" } });
export const fail = (message: string, status = 400) => json({ error: message }, status);
