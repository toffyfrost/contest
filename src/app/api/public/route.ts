import { select } from "@/lib/db";
import { board, fail, getCriteria, getEvent, getJudges, getLineup, getStage, json, publicJudge, publicTeam } from "@/lib/contest";
import type { Submission } from "@/lib/types";

/**
 * Public event data. Rankings are included only when the admin has revealed
 * the board, or when the caller holds the MC key (`?k=`).
 */
export async function GET(req: Request) {
  const k = new URL(req.url).searchParams.get("k");
  const [event, stage, lineup, judges, criteria] = await Promise.all([getEvent(), getStage(), getLineup(), getJudges(), getCriteria()]);
  const { mc_key, ...publicEvent } = event;
  const mc = Boolean(k) && k === mc_key;
  if (k && !mc) return fail("ลิงก์พิธีกรไม่ถูกต้อง", 403);

  const base = {
    event: publicEvent,
    stage,
    // the MC (holder of the key) also gets the member list so the next act can be introduced before it starts
    lineup: lineup.map((t) => (mc ? { ...publicTeam(t), members: t.members } : publicTeam(t))),
    judges: judges.map(publicJudge),
    criteria,
    mc,
  };
  if (!mc && !event.show_board) return json({ ...base, rows: null, submissions: null });

  const b = await board();
  const subs = mc ? await select<Submission>("submissions") : null;
  return json({ ...base, rows: b.rows, submissions: subs?.map(({ team_id, judge_id }) => ({ team_id, judge_id })) ?? null });
}
