begin;
alter table public.costume_contest add column if not exists current_finalist_id uuid references public.costume_finalists(contestant_id);
alter table public.costume_contest add column if not exists last_finalist_id uuid references public.costume_finalists(contestant_id);
create or replace function public.stage_costume_finalist(p_id uuid) returns void
language plpgsql security invoker set search_path=public as $$
begin
  perform 1 from costume_contest where id=1 and phase='final' for update;
  if not found then raise exception 'ยังไม่เปิดรอบตัดสิน'; end if;
  if p_id is not null and not exists(select from costume_finalists where contestant_id=p_id) then
    raise exception 'ไม่ใช่ผู้เข้ารอบ';
  end if;
  update costume_contest set current_finalist_id=p_id,last_finalist_id=coalesce(p_id,last_finalist_id),updated_at=now() where id=1;
end $$;
revoke execute on function public.stage_costume_finalist(uuid) from public,anon,authenticated;
grant execute on function public.stage_costume_finalist(uuid) to service_role;
commit;
