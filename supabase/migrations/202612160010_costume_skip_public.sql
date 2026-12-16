begin;

-- Give admins a deliberate shortcut from setup to the judges' round. All
-- registered contestants become finalists so nobody is silently removed
-- when public voting is skipped.
create or replace function public.skip_costume_public_round()
returns void
language plpgsql
set search_path=public
as $$
declare
  stage text;
  selected uuid[];
  ignored_votes integer;
begin
  select phase into strict stage
    from public.costume_contest
    where id=1
    for update;

  if stage not in ('setup','voting') then
    raise exception 'ข้ามโหวตได้เฉพาะก่อนเริ่มรอบกรรมการ';
  end if;
  if not exists(select 1 from public.costume_contestants)
     or not exists(select 1 from public.costume_criteria)
     or not exists(select 1 from public.costume_judges) then
    raise exception 'เพิ่มผู้ประกวด เกณฑ์ และกรรมการก่อนเริ่มรอบกรรมการ';
  end if;
  if exists(select 1 from public.judges where line_user_id is null) then
    raise exception 'กรรมการทุกท่านต้องผูก LINE ก่อนเริ่มรอบตัดสิน';
  end if;

  select array_agg(id order by bib) into selected
    from public.costume_contestants;
  select count(*) into ignored_votes from public.costume_votes;
  insert into public.costume_finalists(contestant_id)
    select unnest(selected);
  update public.costume_contest
    set phase='final', updated_at=now()
    where id=1;
  insert into public.costume_audit(action,payload)
    values('skip_public',jsonb_build_object(
      'contestant_ids',to_jsonb(selected),
      'contestant_count',cardinality(selected),
      'public_votes_ignored',ignored_votes
    ));
end;
$$;

revoke all on function public.skip_costume_public_round() from public,anon,authenticated;
grant execute on function public.skip_costume_public_round() to service_role;

commit;
