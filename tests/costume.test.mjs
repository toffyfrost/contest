import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("costume vote, cutoff draw, complete judging and recorded final decision", async t => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls; create table judges(id uuid primary key, line_user_id text);");
  await db.exec(await readFile(new URL("../supabase/migrations/202612150006_costume.sql",import.meta.url),"utf8"));
  const judge = "10000000-0000-0000-0000-000000000000";
  await db.query("insert into judges values($1,'line')",[judge]);
  const run = (action, payload={}) => db.query("select manage_costume($1::jsonb)",[JSON.stringify({action,...payload})]);
  for (let bib=1;bib<=6;bib++) await run("contestant",{contestant:{
    bib,real_name:"Example "+bib,nickname:"Test",department:"Demo",photo_url:"https://example.org/photo.jpg",
  }});
  await assert.rejects(run("contestant",{contestant:{bib:1,real_name:"A",nickname:"A",department:"X",photo_url:"https://example.org/p.jpg"}}),/unique/);
  await run("criteria",{criteria:[{name:"Costume",max_score:10},{name:"Presentation",max_score:5}]});
  await run("judges",{judge_ids:[judge]});
  const contestants=(await db.query("select id from costume_contestants order by bib")).rows.map(r=>r.id);
  const [first,second]=contestants;
  const vote = (device, contestant) => db.query("select cast_costume_vote($1,$2)",[device,contestant]);
  await assert.rejects(vote("a",first),/ปิดรับโหวต/);
  await run("phase",{phase:"voting"});
  await vote("a",first);
  await assert.rejects(vote("a",second),/unique/);
  await run("phase",{phase:"closed"});
  await assert.rejects(vote("b",second),/ปิดรับโหวต/);
  await assert.rejects(run("finalists",{contestant_ids:contestants.slice(1),reason:"Draw"}),/คะแนนโหวต/);
  const finalists=contestants.slice(0,5);
  await assert.rejects(run("finalists",{contestant_ids:finalists}),/จับสลาก/);
  await run("finalists",{contestant_ids:finalists,reason:"Draw witnessed by organisers"});
  await db.exec(await readFile(new URL("../supabase/migrations/202612150007_costume_stage.sql",import.meta.url),"utf8"));
  const stage = id => db.query("select stage_costume_finalist($1)",[id]);
  await assert.rejects(stage(contestants[5]),/ไม่ใช่ผู้เข้ารอบ/);
  await stage(first);
  assert.equal((await db.query("select current_finalist_id from costume_contest")).rows[0].current_finalist_id,first);
  await stage(null);
  assert.deepEqual((await db.query("select current_finalist_id,last_finalist_id from costume_contest")).rows[0], {current_finalist_id:null,last_finalist_id:first});

  await assert.rejects(run("finalize"),/คะแนนไม่ครบ/);
  const [fashion,show]=(await db.query("select id from costume_criteria order by sort")).rows.map(r=>r.id);
  const score=(values)=>db.query("select save_costume_sheet($1,$2::jsonb)",[judge,JSON.stringify(values)]);
  await assert.rejects(score({[first]:{[fashion]:9,[show]:5}}),/กรอกคะแนนให้ครบ/);
  const values=Object.fromEntries(finalists.map((id,i)=>[id,{[fashion]:i<2?8:7,[show]:i<2?4:5}]));
  await assert.rejects(score({...values,[first]:{[fashion]:11,[show]:0}}),/คะแนนไม่ถูกต้อง/);
  await score(values);
  await assert.rejects(score(values),/ส่งคะแนนแล้ว/);
  await assert.rejects(run("finalize"),/คำชี้ขาด/);
  await assert.rejects(run("decision",{winner_id:finalists[2],reason:"Invalid"}),/คะแนนเสมอ/);
  await run("decision",{winner_id:second,reason:"Judge decision"});
  await run("finalize");
  await assert.rejects(stage(first),/รอบตัดสิน/);
  assert.equal((await db.query("select decision->>'winner_id' winner from costume_contest")).rows[0].winner,second);
  await db.exec("set role anon");
  await assert.rejects(db.query("select * from costume_votes"),/permission denied/);
});
