import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("certification requires every sheet and mark, hides results, audits reopening and resets", async t => {
  const db = new PGlite();
  t.after(() => db.close());
  const sql = file => readFile(new URL("../supabase/" + file, import.meta.url), "utf8");
  const schema = (await sql("schema.sql")).split("-- Realtime:")[0]
    .replace("create extension if not exists pgcrypto;", "")
    .replace("encode(gen_random_bytes(8), 'hex')", "'test'");
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls;" + schema);
  await db.exec(await sql("migrations/202612150001_atomic_judge_scores.sql"));
  const migration = await sql("migrations/202612150002_results.sql");
  await db.exec(migration);
  await db.exec(migration);
  await db.exec(`
    insert into events(id) values(1);
    insert into stage_state(id) values(1);
    insert into teams(name,line_user_id,status) values('A','a','approved'),('B','b','approved'),('C','c','pending');
    insert into judges(name,invite_code) values('X','x'),('Y','y');
    insert into criteria(name,max_score) values('A',10),('B',5);
    grant all on all tables in schema public to service_role;
    set role service_role;
  `);
  const run = (action, args = {}) => db.query("select change_contest_results($1::jsonb)", [JSON.stringify({ action, ...args })]);
  const first = async q => (await db.query(q)).rows[0];
  await assert.rejects(run("revealResults", {step:1}));
  await assert.rejects(run("certifyResults"));
  await db.exec("insert into submissions select t.id,j.id,now() from teams t cross join judges j where t.status='approved'");
  await assert.rejects(run("certifyResults"));
  await db.exec("insert into scores select team_id,judge_id,c.id,0 from submissions cross join criteria c");
  await run("certifyResults");
  assert.equal((await first("select reveal_step from stage_state")).reveal_step,0);
  await assert.rejects(run("revealResults",{step:5}));
  for (const step of [1,2,3,4]) {
    for (const invalid of [step-1, step+1, 0]) {
      await assert.rejects(run("revealResults",{step:invalid}));
    }
    await run("revealResults",{step});
    assert.equal((await first("select reveal_step from stage_state")).reveal_step,step);
  }
  const {team_id:teamId,judge_id:judgeId} = await first("select * from submissions");
  await assert.rejects(run("reopenSubmission",{teamId,judgeId,reason:" "}));
  await run("reopenSubmission",{teamId,judgeId,reason:"correction"});
  const state = await first("select * from result_state");
  assert.equal(state.history[0].old_scores.length,2);
  assert.equal(state.snapshot,null);
  assert.equal(state.step,0);
  assert.equal((await first("select count(*)::int n from submissions")).n,3);
  await assert.rejects(run("certifyResults"));
  await run("resetEvent");
  assert.equal((await first("select count(*)::int n from scores")).n,0);
  await db.exec("set role anon");
  await assert.rejects(db.query("select * from result_state"));
  await assert.rejects(run("resetEvent"));
});

test("local certification freezes data, enforces sequential reveals and protects unrevealed rankings", async () => {
  const { changeLocalResults, visibleRows, rank } = await import("../src/lib/results.ts");
  const state = {history:[],snapshot:null,step:0};
  const db = {
    teams:["A","B","C","D"].map((id,i)=>({id, status:"approved", perform_order:4-i, lead_phone:"private"})),
    judges:[{id:"J"}], criteria:[{id:"X",max_score:10},{id:"Y",max_score:10}],
    scores:[], submissions:[], stage_state:[{pulse:0}], result_state:[state], events:[{}],
  };
  const run = (action,args={}) => changeLocalResults(db,{action,...args});
  for (const team of db.teams) {
    const sheet = {team_id:team.id,judge_id:"J"};
    db.submissions.push(sheet);
    const first = team.id === "A" ? 6 : 5;
    db.scores.push({...sheet, criterion_id:"X", value:first}, {...sheet, criterion_id:"Y", value:10-first});
  }
  run("certifyResults");
  db.scores[0].value=0;
  const {teams, criteria, scores, submissions}=state.snapshot;
  const rows=rank(teams,criteria,scores,submissions);
  assert.deepEqual(rows.map(r=>r.team.id),["A","D","C","B"]);
  assert.deepEqual(rows.map(r=>r.rank),[1,2,3,4]);
  assert.equal("lead_phone" in rows[0].team,false);
  assert.equal(visibleRows(rows,0),null);
  for (const step of [1,2,3,4]) {
    for (const invalid of [step-1, step+1, 0]) assert.throws(()=>run("revealResults",{step:invalid}));
    run("revealResults",{step});
    assert.deepEqual(visibleRows(rows,state.step).map(r=>r.rank),[null,[3],[2,3],[1,2,3],[1,2,3,4]][step]);
  }
  run("reopenSubmission",{teamId:"A",judgeId:"J",reason:"correct"});
  assert.equal(state.snapshot,null);
  assert.equal(state.step,0);
  assert.equal(state.history[0].old_scores[0].value,0);
  assert.throws(()=>run("certifyResults"));
});
