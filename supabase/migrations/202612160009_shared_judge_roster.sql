begin;

-- The global judges table is the single source of truth. Preserve the
-- compatibility table so existing scoring routines and records keep working.
alter table public.costume_judges alter column line_user_id drop not null;

create or replace function public.sync_costume_judges_from_roster()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  delete from public.costume_judges;
  insert into public.costume_judges(judge_id,line_user_id)
    select id,line_user_id from public.judges order by sort;
  return null;
end;
$$;

create or replace function public.guard_judge_roster_during_costume()
returns trigger language plpgsql set search_path=public as $$
declare contest_phase text; roster_changed boolean := true;
begin
  select phase into contest_phase from public.costume_contest where id=1;
  if TG_OP='UPDATE' then
    roster_changed := old.id is distinct from new.id or old.line_user_id is distinct from new.line_user_id;
  end if;
  if contest_phase in ('closed','final') and roster_changed then
    raise exception 'ปิดโหวตหรือเริ่มตัดสินแล้ว แก้รายชื่อกรรมการไม่ได้';
  end if;
  if contest_phase='voting' and roster_changed then
    if TG_OP <> 'UPDATE' or old.id is distinct from new.id or old.line_user_id is not null or new.line_user_id is null then
      raise exception 'ระหว่างเปิดโหวต เพิ่ม ลบ หรือยกเลิกกรรมการไม่ได้';
    end if;
  end if;
  if TG_OP='DELETE' then return old; end if;
  return new;
end;
$$;

create or replace function public.guard_costume_phase_roster()
returns trigger language plpgsql set search_path=public as $$
begin
  if new.phase in ('closed','final') and old.phase is distinct from new.phase
     and exists(select 1 from public.judges where line_user_id is null) then
    raise exception 'กรรมการทุกท่านต้องผูก LINE ก่อนปิดโหวตหรือเริ่มรอบตัดสิน';
  end if;
  return new;
end;
$$;

revoke all on function public.sync_costume_judges_from_roster() from public,anon,authenticated;
revoke all on function public.guard_judge_roster_during_costume() from public,anon,authenticated;
revoke all on function public.guard_costume_phase_roster() from public,anon,authenticated;
grant execute on function public.sync_costume_judges_from_roster() to service_role;
grant execute on function public.guard_judge_roster_during_costume() to service_role;
grant execute on function public.guard_costume_phase_roster() to service_role;

drop trigger if exists sync_costume_judges_from_roster on public.judges;
create trigger sync_costume_judges_from_roster after insert or update or delete on public.judges
for each statement execute function public.sync_costume_judges_from_roster();

drop trigger if exists guard_judge_roster_during_costume on public.judges;
create trigger guard_judge_roster_during_costume before insert or update or delete on public.judges
for each row execute function public.guard_judge_roster_during_costume();

drop trigger if exists guard_costume_phase_roster on public.costume_contest;
create trigger guard_costume_phase_roster before update of phase on public.costume_contest
for each row execute function public.guard_costume_phase_roster();

insert into public.costume_audit(action,payload)
values('judge_roster_unified',jsonb_build_object(
  'previous_judge_ids',(select coalesce(jsonb_agg(judge_id),'[]'::jsonb) from public.costume_judges),
  'shared_judges',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'line_linked',line_user_id is not null)),'[]'::jsonb) from public.judges)
));

delete from public.costume_judges;
insert into public.costume_judges(judge_id,line_user_id)
  select id,line_user_id from public.judges order by sort;

-- Prevent per-activity assignment writes. The admin's shared Judges tab edits
-- public.judges; the trigger maintains this legacy mirror automatically.
revoke insert,update,delete on public.costume_judges from public,anon,authenticated,service_role;
grant select on public.costume_judges to service_role;

commit;
