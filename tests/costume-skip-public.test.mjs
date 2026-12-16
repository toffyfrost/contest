import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("admin can skip public voting and send every contestant directly to judging", async t => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls; create table judges(id uuid primary key, line_user_id text, sort integer not null default 1);");
  await db.exec(await readFile(new URL("../supabase/migrations/202612150006_costume.sql", import.meta.url), "utf8"));
  await db.exec(await readFile(new URL("../supabase/migrations/202612160009_shared_judge_roster.sql", import.meta.url), "utf8"));
  await db.exec(await readFile(new URL("../supabase/migrations/202612160010_costume_skip_public.sql", import.meta.url), "utf8"));

  const judge = "10000000-0000-0000-0000-000000000000";
  await db.query("insert into judges values($1,'line')", [judge]);
  const manage = (action, payload={}) => db.query("select manage_costume($1::jsonb)", [JSON.stringify({action,...payload})]);
  for (let bib=1; bib<=7; bib++) await manage("contestant", {contestant:{bib,real_name:`Name ${bib}`,nickname:`N${bib}`,department:"Demo",photo_url:"https://example.org/photo.jpg"}});
  await manage("criteria", {criteria:[{name:"Stage presence",max_score:10}]});
  await manage("judges", {judge_ids:[judge]});

  await db.query("select skip_costume_public_round()");
  assert.equal((await db.query("select phase from costume_contest")).rows[0].phase, "final");
  assert.equal((await db.query("select count(*)::int count from costume_finalists")).rows[0].count, 7);
  assert.equal((await db.query("select count(*)::int count from costume_votes")).rows[0].count, 0);
  assert.equal((await db.query("select action from costume_audit order by id desc limit 1")).rows[0].action, "skip_public");
  const criterion = (await db.query("select id from costume_criteria")).rows[0].id;
  const scoreAllFromZero = Object.fromEntries((await db.query("select contestant_id from costume_finalists")).rows.map(row=>[row.contestant_id,{[criterion]:0}]));
  await db.query("select save_costume_sheet($1,$2::jsonb)", [judge,JSON.stringify(scoreAllFromZero)]);
  assert.equal((await db.query("select count(*)::int count from costume_sheets")).rows[0].count, 7);
  await assert.rejects(db.query("select cast_costume_vote('device-hash',(select id from costume_contestants limit 1))"), /ปิดรับโหวตแล้ว/);
  await assert.rejects(db.query("select skip_costume_public_round()"), /ข้ามโหวตได้เฉพาะก่อนเริ่มรอบกรรมการ/);
});

test("public skip is blocked when any shared judge is not linked to LINE", async t => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls; create table judges(id uuid primary key, line_user_id text, sort integer not null default 1);");
  await db.exec(await readFile(new URL("../supabase/migrations/202612150006_costume.sql", import.meta.url), "utf8"));
  await db.exec(await readFile(new URL("../supabase/migrations/202612160009_shared_judge_roster.sql", import.meta.url), "utf8"));
  await db.exec(await readFile(new URL("../supabase/migrations/202612160010_costume_skip_public.sql", import.meta.url), "utf8"));
  const judge = "10000000-0000-0000-0000-000000000000";
  await db.query("insert into judges values($1,null)", [judge]);
  const manage = (action, payload={}) => db.query("select manage_costume($1::jsonb)", [JSON.stringify({action,...payload})]);
  await manage("contestant", {contestant:{bib:1,real_name:"Name",nickname:"N",department:"Demo",photo_url:"https://example.org/photo.jpg"}});
  await manage("criteria", {criteria:[{name:"Stage presence",max_score:10}]});
  await assert.rejects(db.query("select skip_costume_public_round()"), /กรรมการทุกท่านต้องผูก LINE/);
  assert.equal((await db.query("select phase from costume_contest")).rows[0].phase, "setup");
  assert.equal((await db.query("select count(*)::int count from costume_finalists")).rows[0].count, 0);
});

test("admin can skip an active public round; existing votes are audited and ignored for judging", async t => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls; create table judges(id uuid primary key, line_user_id text, sort integer not null default 1);");
  await db.exec(await readFile(new URL("../supabase/migrations/202612150006_costume.sql", import.meta.url), "utf8"));
  await db.exec(await readFile(new URL("../supabase/migrations/202612160009_shared_judge_roster.sql", import.meta.url), "utf8"));
  await db.exec(await readFile(new URL("../supabase/migrations/202612160010_costume_skip_public.sql", import.meta.url), "utf8"));

  const judge = "10000000-0000-0000-0000-000000000000";
  await db.query("insert into judges values($1,'line',1)", [judge]);
  const manage = (action,payload={}) => db.query("select manage_costume($1::jsonb)", [JSON.stringify({action,...payload})]);
  for (let bib=1; bib<=3; bib++) await manage("contestant", {contestant:{bib,real_name:`Name ${bib}`,nickname:`N${bib}`,department:"Demo",photo_url:"https://example.org/photo.jpg"}});
  await manage("criteria", {criteria:[{name:"Stage presence",max_score:10}]});
  await manage("judges", {judge_ids:[judge]});
  const first = (await db.query("select id from costume_contestants order by bib limit 1")).rows[0].id;
  await manage("phase", {phase:"voting"});
  await db.query("select cast_costume_vote('device-hash',$1)", [first]);

  await db.query("select skip_costume_public_round()");
  assert.equal((await db.query("select phase from costume_contest")).rows[0].phase, "final");
  assert.equal((await db.query("select count(*)::int count from costume_finalists")).rows[0].count, 3);
  assert.equal((await db.query("select payload->>'public_votes_ignored' count from costume_audit where action='skip_public'")).rows[0].count, "1");
  await assert.rejects(db.query("select cast_costume_vote('second-device',$1)",[first]), /ปิดรับโหวตแล้ว/);
});
