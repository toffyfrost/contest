begin;
create table if not exists costume_contest (
 id integer primary key check (id=1), phase text not null default 'setup' check (phase in ('setup','voting','closed','final','finalized')),
 tie_selections jsonb not null default '[]', decision jsonb, updated_at timestamptz not null default now()
);
insert into costume_contest(id) values(1) on conflict do nothing;
create table if not exists costume_contestants (
 id uuid primary key default gen_random_uuid(), real_name text not null, nickname text not null, bib integer not null unique check(bib>0),
 department text not null, photo_url text not null, created_at timestamptz not null default now()
);
create table if not exists costume_criteria (
 id uuid primary key default gen_random_uuid(), sort integer not null, name text not null, max_score numeric not null check(max_score>0)
);
create table if not exists costume_judges (judge_id uuid primary key, line_user_id text not null unique);
create table if not exists costume_votes (
 id uuid primary key default gen_random_uuid(), voter_hash text not null unique, contestant_id uuid not null references costume_contestants(id), created_at timestamptz not null default now()
);
create table if not exists costume_sheets (
 judge_id uuid not null, contestant_id uuid not null references costume_contestants(id), criterion_id uuid not null references costume_criteria(id),
 value numeric not null check(value>=0), primary key(judge_id,contestant_id,criterion_id)
);
create table if not exists costume_submissions (
 judge_id uuid primary key, submitted_at timestamptz not null default now()
);
create table if not exists costume_audit (id bigserial primary key, action text not null, payload jsonb not null default '{}', created_at timestamptz not null default now());
create or replace function public.cast_costume_vote(p_voter_hash text,p_contestant uuid) returns void language plpgsql security invoker set search_path=public as $$
begin
 perform 1 from costume_contest where id=1 and phase='voting' for update;
 if not found then raise exception 'ปิดรับโหวตแล้ว'; end if;
 if not exists(select 1 from costume_contestants where id=p_contestant) then raise exception 'ไม่พบผู้เข้าประกวด'; end if;
 insert into costume_votes(voter_hash,contestant_id) values(p_voter_hash,p_contestant);
end $$;

create table costume_finalists (
 contestant_id uuid primary key references costume_contestants(id)
);

create function costume_top_judged() returns setof uuid language sql stable set search_path=public as $$
 select contestant_id from (
   select contestant_id, dense_rank() over(order by sum(value) desc,
     sum(value) filter(where criterion_id=(select id from costume_criteria order by sort limit 1)) desc) rank
   from costume_sheets group by contestant_id
 ) ranked where rank=1
$$;

create function save_costume_sheet(p_judge uuid,p_values jsonb) returns void language plpgsql set search_path=public as $$
declare f record; c record; raw jsonb; v numeric;
begin
 perform 1 from costume_contest where id=1 and phase='final' for update;
 if not found then raise exception 'ยังไม่เปิดรอบกรรมการ'; end if;
 if not exists(select 1 from costume_judges where judge_id=p_judge) then raise exception 'ไม่มีสิทธิ์กรรมการ'; end if;
 if exists(select 1 from costume_submissions where judge_id=p_judge) then raise exception 'ส่งคะแนนแล้ว'; end if;
 for f in select * from costume_finalists loop
   for c in select * from costume_criteria loop
      raw := p_values -> f.contestant_id::text -> c.id::text;
      if raw is null or jsonb_typeof(raw)<>'number' then raise exception 'กรอกคะแนนให้ครบ'; end if;
      v := (raw #>> '{}')::numeric;
      if v<0 or v>c.max_score or trunc(v)<>v then raise exception 'คะแนนไม่ถูกต้อง'; end if;
      insert into costume_sheets values(p_judge,f.contestant_id,c.id,v);
   end loop;
 end loop;
 insert into costume_submissions(judge_id) values(p_judge);
end $$;

create function manage_costume(cmd jsonb) returns void language plpgsql set search_path=public as $$
declare stage text; act text:=cmd->>'action'; item jsonb; ident uuid; ids uuid[]; top_count integer;
 winners uuid[]; winner uuid; cutoff bigint;
begin
 select phase into strict stage from costume_contest where id=1 for update;
 if act in ('contestant','deleteContestant','criteria','judges') and stage<>'setup' then
   raise exception 'เปิดโหวตแล้ว แก้การตั้งค่าไม่ได้';
 end if;
 case act
 when 'contestant' then
   item:=cmd->'contestant';
   ident:=coalesce(nullif(item->>'id','')::uuid,gen_random_uuid());
   if exists(select 1 from unnest(array[item->>'real_name',item->>'nickname',item->>'department']) x
      where nullif(trim(x),'') is null or length(x)>120)
      or coalesce(item->>'photo_url','') !~ '^https://[^/]+/.+' then raise exception 'กรุณากรอกข้อมูลและรูปให้ครบ'; end if;
   insert into costume_contestants(id,real_name,nickname,bib,department,photo_url)
     values(ident,trim(item->>'real_name'),trim(item->>'nickname'),(item->>'bib')::integer,trim(item->>'department'),item->>'photo_url')
   on conflict(id) do update set real_name=excluded.real_name,nickname=excluded.nickname,bib=excluded.bib,department=excluded.department,photo_url=excluded.photo_url;
 when 'deleteContestant' then delete from costume_contestants where id=(cmd->>'id')::uuid;
 when 'criteria' then
   delete from costume_criteria;
   insert into costume_criteria(sort,name,max_score)
     select ord,trim(x->>'name'),(x->>'max_score')::integer from jsonb_array_elements(cmd->'criteria') with ordinality a(x,ord)
     where length(trim(x->>'name')) between 1 and 120;
   if not found or (select count(*) from costume_criteria)>20
     or (select count(*) from costume_criteria)<>jsonb_array_length(cmd->'criteria')
     then raise exception 'กรุณาตรวจสอบเกณฑ์คะแนน'; end if;
 when 'judges' then
   delete from costume_judges;
   if exists(select 1 from jsonb_array_elements_text(cmd->'judge_ids') a(x)
     left join judges j on j.id=x::uuid where j.line_user_id is null)
     then raise exception 'เลือกเฉพาะกรรมการที่ผูก LINE แล้ว'; end if;
   insert into costume_judges(judge_id,line_user_id)
     select distinct j.id,j.line_user_id from jsonb_array_elements_text(cmd->'judge_ids') a(x) join judges j on j.id=x::uuid;
 when 'phase' then
   if stage='setup' and cmd->>'phase'='voting' then
     if not exists(select 1 from costume_contestants) or not exists(select 1 from costume_criteria)
        or not exists(select 1 from costume_judges) then raise exception 'เพิ่มผู้ประกวด เกณฑ์ และกรรมการก่อนเปิดโหวต'; end if;
     update costume_contest set phase='voting' where id=1;
   elsif stage='voting' and cmd->>'phase'='closed' then
     update costume_contest set phase='closed' where id=1;
   else raise exception 'เปลี่ยนรอบไม่ได้'; end if;
 when 'finalists' then
   if stage<>'closed' then raise exception 'ปิดโหวตก่อน'; end if;
   select least(5,count(*)) into top_count from costume_contestants;
   select array_agg(distinct x::uuid) into ids from jsonb_array_elements_text(cmd->'contestant_ids') a(x);
   if coalesce(cardinality(ids),0)<>top_count then raise exception 'จำนวนผู้เข้ารอบไม่ถูกต้อง'; end if;
   with totals as (
      select c.id,count(v.id) n from costume_contestants c left join costume_votes v on v.contestant_id=c.id group by c.id
   ) select n into cutoff from totals order by n desc offset (top_count-1) limit 1;
   if exists(select 1 from unnest(ids) x left join costume_contestants c on c.id=x where c.id is null)
      or exists(select 1 from costume_contestants c where
       (c.id=any(ids) and (select count(*) from costume_votes v where v.contestant_id=c.id)<cutoff)
       or (not(c.id=any(ids)) and (select count(*) from costume_votes v where v.contestant_id=c.id)>cutoff))
      then raise exception 'รายชื่อไม่ตรงกับคะแนนโหวต'; end if;
   if exists(select 1 from costume_contestants c where not(c.id=any(ids))
      and (select count(*) from costume_votes v where v.contestant_id=c.id)=cutoff)
      and nullif(trim(cmd->>'reason'),'') is null then raise exception 'บันทึกผลจับสลากก่อน'; end if;
   insert into costume_finalists select unnest(ids);
   update costume_contest set phase='final',tie_selections=to_jsonb(ids) where id=1;
 when 'decision','finalize' then
   if stage<>'final' or exists(select 1 from costume_judges j where not exists(select 1 from costume_submissions s where s.judge_id=j.judge_id))
     then raise exception 'ยังส่งคะแนนไม่ครบ'; end if;
   select array_agg(x) into winners from costume_top_judged() x;
   if act='decision' then
     winner:=(cmd->>'winner_id')::uuid;
     if cardinality(winners)<2 or not coalesce(winner=any(winners),false) or nullif(trim(cmd->>'reason'),'') is null
       then raise exception 'เลือกผู้ที่คะแนนเสมอและบันทึกเหตุผล'; end if;
     update costume_contest set decision=jsonb_build_object('winner_id',winner,'reason',trim(cmd->>'reason')) where id=1;
   else
     if cardinality(winners)=1 then winner:=winners[1];
     else select (decision->>'winner_id')::uuid into winner from costume_contest where id=1; end if;
     if not coalesce(winner=any(winners),false) then raise exception 'กรุณาบันทึกคำชี้ขาด'; end if;
     update costume_contest set phase='finalized',decision=coalesce(decision,'{}')||jsonb_build_object('winner_id',winner) where id=1;
   end if;
 else raise exception 'ไม่รู้จักคำสั่ง';
 end case;
 update costume_contest set updated_at=now() where id=1;
 if act in ('phase','finalists','decision','finalize') then insert into costume_audit(action,payload) values(act,cmd); end if;
end $$;

do $$
declare rel text;
begin
 foreach rel in array array['costume_contest','costume_contestants','costume_criteria','costume_judges','costume_votes','costume_sheets','costume_submissions','costume_audit','costume_finalists'] loop
  execute format('alter table public.%I enable row level security',rel);
  execute format('revoke all on public.%I from public,anon,authenticated',rel);
  execute format('grant select,insert,update,delete on public.%I to service_role',rel);
 end loop;
end $$;
grant usage,select on sequence costume_audit_id_seq to service_role;
revoke execute on function cast_costume_vote(text,uuid), save_costume_sheet(uuid,jsonb), manage_costume(jsonb), costume_top_judged() from public,anon,authenticated;
grant execute on function cast_costume_vote(text,uuid), save_costume_sheet(uuid,jsonb), manage_costume(jsonb), costume_top_judged() to service_role;
create function costume_vote_counts() returns table(contestant_id uuid, count bigint)
 language sql stable set search_path=public as $$
 select v.contestant_id,count(*) from costume_votes v group by v.contestant_id
$$;
revoke execute on function costume_vote_counts() from public,anon,authenticated;
grant execute on function costume_vote_counts() to service_role;
commit;
