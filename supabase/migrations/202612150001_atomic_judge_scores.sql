-- Atomic judge draft writes and final submissions. Apply in Supabase SQL Editor.
create or replace function public.submit_team_scores(
  p_team_id uuid,
  p_judge_id uuid,
  p_values jsonb,
  p_submit boolean default false
) returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_stage stage_state%rowtype;
  v_criterion record;
  v_raw jsonb;
  v_value numeric;
begin
  -- Every score mutation serializes against stage transitions and other submissions.
  select * into v_stage from stage_state where id = 1 for update;
  if not found or v_stage.phase <> 'scoring' or v_stage.current_team_id is distinct from p_team_id then
    raise exception 'ทีมนี้ปิดรับคะแนนแล้ว';
  end if;
  if exists (select 1 from submissions where team_id = p_team_id and judge_id = p_judge_id) then
    raise exception 'ส่งคะแนนทีมนี้ไปแล้ว';
  end if;
  if not exists (select 1 from teams where id = p_team_id and status = 'approved') then
    raise exception 'ไม่พบทีมที่กำลังแสดง';
  end if;
  if not exists (select 1 from judges where id = p_judge_id) then
    raise exception 'ไม่พบกรรมการ';
  end if;

  if p_submit and not exists(select 1 from criteria) then raise exception 'ยังไม่มีเกณฑ์'; end if;
  for v_criterion in select id, name, max_score from criteria loop
    v_raw := p_values -> (v_criterion.id::text);
    if v_raw is null then
      if p_submit then raise exception 'ยังไม่ได้ให้คะแนน "%"', v_criterion.name; end if;
      continue;
    end if;
    begin
      v_value := (v_raw #>> '{}')::numeric;
    exception when others then
      raise exception 'คะแนน "%" ไม่ถูกต้อง', v_criterion.name;
    end;
    if v_value < 0 or v_value > v_criterion.max_score then
      raise exception 'คะแนน "%" ต้องอยู่ระหว่าง 0–%', v_criterion.name, v_criterion.max_score;
    end if;
  end loop;

  insert into scores(team_id, judge_id, criterion_id, value)
  select p_team_id, p_judge_id, c.id, round(((p_values ->> c.id::text)::numeric) * 2) / 2
  from criteria c where p_values ? c.id::text
  on conflict (team_id, judge_id, criterion_id) do update set value = excluded.value;

  if p_submit then
    insert into submissions(team_id, judge_id, submitted_at)
    values (p_team_id, p_judge_id, now());
  end if;
end;
$$;

revoke all on function public.submit_team_scores(uuid, uuid, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.submit_team_scores(uuid, uuid, jsonb, boolean) to service_role;
