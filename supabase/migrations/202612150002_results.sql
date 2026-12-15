-- stage_state is public via Realtime. Never put scores or audit records there.
begin;
alter table public.stage_state
  add column if not exists result_status text not null default 'provisional' check (result_status in ('provisional','certified')),
  add column if not exists reveal_step integer not null default 0 check (reveal_step between 0 and 4),
  add column if not exists certified_at timestamptz;
create table if not exists public.result_state (
  id integer primary key check (id = 1),
  snapshot jsonb,
  history jsonb not null default '[]',
  step integer not null default 0 check (step between 0 and 4)
);
alter table public.result_state enable row level security;
revoke all on public.result_state from public, anon, authenticated;
grant select, update on public.result_state to service_role;
insert into public.result_state(id) values (1) on conflict do nothing;

create or replace function public.change_contest_results(cmd jsonb)
returns void language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  act text := cmd->>'action';
  tid uuid;
  jid uuid;
  n integer := 0;
  previous_step integer;
  log_entry jsonb := jsonb_build_object('action', act, 'at', now());
  frozen jsonb;
begin
  perform 1 from stage_state where id=1 for update;
  if not found then raise exception 'ไม่พบเวที'; end if;
  select snapshot, step into strict frozen, previous_step from result_state where id=1 for update;
  if act='certifyResults' then
    if frozen is not null then raise exception 'รับรองผลแล้ว'; end if;
    lock table teams, judges, criteria, scores, submissions in share mode;
    if not exists(select from teams where status='approved') or not exists(select from judges)
       or not exists(select from criteria) then raise exception 'ต้องมีทีม กรรมการ และเกณฑ์'; end if;
    if exists(
      select from teams t cross join judges j cross join criteria c
      left join submissions b on b.team_id=t.id and b.judge_id=j.id
      left join scores s on s.team_id=t.id and s.judge_id=j.id and s.criterion_id=c.id
      where t.status='approved' and (b.team_id is null or s.value is null or s.value < 0 or s.value > c.max_score)
    ) then raise exception 'คะแนนไม่ครบหรือไม่ถูกต้อง'; end if;
    frozen := jsonb_build_object(
      'teams', (select jsonb_agg(t) from teams t where status='approved'),
      'criteria', (select jsonb_agg(c) from criteria c),
      'scores', (select jsonb_agg(s) from scores s),
      'submissions', (select jsonb_agg(b) from submissions b));
    update stage_state set phase='finished', current_team_id=null, started_at=null, certified_at=now() where id=1;
  elsif act='revealResults' then
    n := (cmd->>'step')::integer;
    if frozen is null or n is null or n not between 1 and 4 or n <> previous_step + 1 or jsonb_typeof(cmd->'step') <> 'number' then raise exception 'ยังไม่ได้รับรองผลหรือขั้นประกาศไม่ถูกต้อง'; end if;
    log_entry := log_entry || jsonb_build_object('step', n);
  elsif act='reopenSubmission' then
    tid := (cmd->>'teamId')::uuid;
    jid := (cmd->>'judgeId')::uuid;
    if coalesce(trim(cmd->>'reason'),'')='' then raise exception 'กรุณาระบุเหตุผล'; end if;
    delete from submissions where team_id=tid and judge_id=jid;
    if not found then raise exception 'ไม่พบใบคะแนนที่ส่งแล้ว'; end if;
    log_entry := log_entry || jsonb_build_object('team_id',tid,'judge_id',jid,'reason',cmd->>'reason',
      'old_scores',coalesce((select jsonb_agg(s) from scores s where team_id=tid and judge_id=jid),'[]'::jsonb));
    frozen := null;
    update stage_state set phase='scoring', current_team_id=tid, started_at=now(), certified_at=null where id=1;
  elsif act in ('resetEvent','wipeAll') then
    frozen := null;
    update stage_state set phase='idle', current_team_id=null, started_at=null, certified_at=null where id=1;
    delete from scores where team_id is not null;
    delete from submissions where team_id is not null;
    if act='wipeAll' then delete from teams where id is not null; end if;
  else raise exception 'unknown action';
  end if;
  update result_state set snapshot=frozen, step=n, history=jsonb_build_array(log_entry) || history where id=1;
  update events set show_board=(n>0) where id=1;
  update stage_state set pulse=pulse+1, reveal_step=n,
    result_status=case when frozen is null then 'provisional' else 'certified' end where id=1;
end;
$$;
revoke all on function public.change_contest_results(jsonb) from public, anon, authenticated;
grant execute on function public.change_contest_results(jsonb) to service_role;
commit;
