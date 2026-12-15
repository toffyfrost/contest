import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const migration = await readFile(new URL("../supabase/migrations/202612150001_atomic_judge_scores.sql", import.meta.url), "utf8");

async function fixture() {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create table stage_state (id int primary key, current_team_id uuid, phase text);
    create table teams (id uuid primary key, status text);
    create table judges (id uuid primary key);
    create table criteria (id uuid primary key, name text, max_score int);
    create table scores (team_id uuid, judge_id uuid, criterion_id uuid, value numeric, primary key(team_id, judge_id, criterion_id));
    create table submissions (team_id uuid, judge_id uuid, submitted_at timestamptz, primary key(team_id, judge_id));
    insert into stage_state values (1, '00000000-0000-0000-0000-000000000001', 'scoring');
    insert into teams values ('00000000-0000-0000-0000-000000000001','approved'), ('00000000-0000-0000-0000-000000000002','approved');
    insert into judges values ('00000000-0000-0000-0000-000000000003');
    insert into criteria values ('00000000-0000-0000-0000-000000000004','A',10), ('00000000-0000-0000-0000-000000000005','B',5);
  `);
  await db.exec(migration);
  return db;
}

const team = "00000000-0000-0000-0000-000000000001";
const judge = "00000000-0000-0000-0000-000000000003";
const a = "00000000-0000-0000-0000-000000000004";
const b = "00000000-0000-0000-0000-000000000005";
const call = (db, t = team, values = {}, submit = false) => db.query("select submit_team_scores($1::uuid,$2::uuid,$3::jsonb,$4::boolean)", [t, judge, JSON.stringify(values), submit]);

test("accepts zero and complete scores, then rejects duplicate submission", async () => {
  const db = await fixture();
  await call(db, team, { [a]: 0, [b]: 3 }, true);
  const { rows } = await db.query("select value from scores order by criterion_id");
  assert.deepEqual(rows.map((r) => Number(r.value)), [0, 3]);
  await assert.rejects(call(db, team, { [a]: 1, [b]: 1 }, true), /ส่งคะแนนทีมนี้ไปแล้ว/);
});

test("rejects incomplete submission without partial score write", async () => {
  const db = await fixture();
  await assert.rejects(call(db, team, { [a]: 4 }, true), /ยังไม่ได้ให้คะแนน/);
  assert.equal((await db.query("select * from scores")).rows.length, 0);
  assert.equal((await db.query("select * from submissions")).rows.length, 0);
});

test("rejects drafts after submit, late drafts, and wrong team", async () => {
  const db = await fixture();
  await call(db, team, { [a]: 2, [b]: 2 }, true);
  await assert.rejects(call(db, team, { [a]: 9 }, false), /ส่งคะแนนทีมนี้ไปแล้ว/);
  await db.exec("update stage_state set phase='closed'");
  await assert.rejects(call(db, team, { [a]: 1 }, false), /ปิดรับคะแนน/);
  await db.exec("update stage_state set phase='scoring', current_team_id='00000000-0000-0000-0000-000000000002'");
  await assert.rejects(call(db, team, { [a]: 1 }, false), /ปิดรับคะแนน/);
  await assert.rejects(call(db, team, { [a]: 1 }, false), /ปิดรับคะแนน/);
});
