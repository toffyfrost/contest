create or replace function manage_costume(cmd jsonb) returns void language plpgsql set search_path=public as $$
declare stage text; act text:=cmd->>'action'; item jsonb; ident uuid; ids uuid[]; top_count integer; ord integer;
 winners uuid[]; winner uuid; cutoff bigint; expected integer;
begin
 select phase into strict stage from costume_contest where id=1 for update;
 if act in ('contestant','deleteContestant','criteria','judges') and stage<>'setup' then
   raise exception 'เปิดโหวตแล้ว แก้การตั้งค่าไม่ได้';
 end if;
 case act
 when 'criteria' then
   if jsonb_typeof(cmd->'criteria')<>'array' then raise exception 'กรุณาตรวจสอบเกณฑ์คะแนน'; end if;
   expected:=jsonb_array_length(cmd->'criteria');
   if expected<1 or expected>20 then raise exception 'เกณฑ์ต้องมี 1 ถึง 20 ข้อ'; end if;
   ids:='{}';
   for item,ord in select x,ordinality::integer from jsonb_array_elements(cmd->'criteria') with ordinality a(x,ordinality) loop
     if nullif(trim(item->>'name'),'') is null or length(trim(item->>'name'))>120
       or coalesce((item->>'max_score')::numeric,0)<=0 or trunc((item->>'max_score')::numeric)<>(item->>'max_score')::numeric then
       raise exception 'กรุณาตรวจสอบชื่อและคะแนนเต็มของเกณฑ์ข้อที่ %',ord;
     end if;
     ident:=nullif(item->>'id','')::uuid;
     if ident is null or not exists(select 1 from costume_criteria where id=ident) then
       ident:=null;
       if ident is null and nullif(item->>'id','') is null then
         select id into ident from costume_criteria where sort=ord order by id limit 1;
       end if;
     end if;
     if ident is null then
       insert into costume_criteria(sort,name,max_score) values(ord,trim(item->>'name'),(item->>'max_score')::numeric) returning id into ident;
     else
       update costume_criteria set sort=ord,name=trim(item->>'name'),max_score=(item->>'max_score')::numeric where id=ident;
       if not found then
         insert into costume_criteria(sort,name,max_score) values(ord,trim(item->>'name'),(item->>'max_score')::numeric) returning id into ident;
       end if;
     end if;
     if ident=any(ids) then raise exception 'เกณฑ์ซ้ำกัน'; end if;
     ids:=array_append(ids,ident);
   end loop;
   if exists(select 1 from costume_sheets s where not(s.criterion_id=any(ids))) then
     raise exception 'ลบเกณฑ์นี้ไม่ได้ เพราะมีใบคะแนนอ้างอิงอยู่';
   end if;
   delete from costume_criteria where not(id=any(ids));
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
 when 'judges' then
   delete from costume_judges;
   if exists(select 1 from jsonb_array_elements_text(cmd->'judge_ids') a(x) left join judges j on j.id=x::uuid where j.line_user_id is null)
     then raise exception 'เลือกเฉพาะกรรมการที่ผูก LINE แล้ว'; end if;
   insert into costume_judges(judge_id,line_user_id) select distinct j.id,j.line_user_id from jsonb_array_elements_text(cmd->'judge_ids') a(x) join judges j on j.id=x::uuid;
 when 'phase' then
   if stage='setup' and cmd->>'phase'='voting' then
     if not exists(select 1 from costume_contestants) or not exists(select 1 from costume_criteria) or not exists(select 1 from costume_judges)
       then raise exception 'เพิ่มผู้ประกวด เกณฑ์ และกรรมการก่อนเปิดโหวต'; end if;
     update costume_contest set phase='voting' where id=1;
   elsif stage='voting' and cmd->>'phase'='closed' then update costume_contest set phase='closed' where id=1;
   else raise exception 'เปลี่ยนรอบไม่ได้'; end if;
 when 'finalists' then
   if stage<>'closed' then raise exception 'ปิดโหวตก่อน'; end if;
   select least(5,count(*)) into top_count from costume_contestants;
   select array_agg(distinct x::uuid) into ids from jsonb_array_elements_text(cmd->'contestant_ids') a(x);
   if coalesce(cardinality(ids),0)<>top_count then raise exception 'จำนวนผู้เข้ารอบไม่ถูกต้อง'; end if;
   with totals as (select c.id,count(v.id) n from costume_contestants c left join costume_votes v on v.contestant_id=c.id group by c.id)
     select n into cutoff from totals order by n desc offset (top_count-1) limit 1;
   if exists(select 1 from unnest(ids) x left join costume_contestants c on c.id=x where c.id is null)
      or exists(select 1 from costume_contestants c where (c.id=any(ids) and (select count(*) from costume_votes v where v.contestant_id=c.id)<cutoff)
      or (not(c.id=any(ids)) and (select count(*) from costume_votes v where v.contestant_id=c.id)>cutoff)) then raise exception 'รายชื่อไม่ตรงกับคะแนนโหวต'; end if;
   if exists(select 1 from costume_contestants c where not(c.id=any(ids)) and (select count(*) from costume_votes v where v.contestant_id=c.id)=cutoff)
      and nullif(trim(cmd->>'reason'),'') is null then raise exception 'บันทึกผลจับสลากก่อน'; end if;
   insert into costume_finalists select unnest(ids);
   update costume_contest set phase='final',tie_selections=to_jsonb(ids) where id=1;
 when 'decision','finalize' then
   if stage<>'final' or exists(select 1 from costume_judges j where not exists(select 1 from costume_submissions s where s.judge_id=j.judge_id)) then raise exception 'ยังส่งคะแนนไม่ครบ'; end if;
   select array_agg(x) into winners from costume_top_judged() x;
   if act='decision' then
     winner:=(cmd->>'winner_id')::uuid;
     if cardinality(winners)<2 or not coalesce(winner=any(winners),false) or nullif(trim(cmd->>'reason'),'') is null then raise exception 'เลือกผู้ที่คะแนนเสมอและบันทึกเหตุผล'; end if;
     update costume_contest set decision=jsonb_build_object('winner_id',winner,'reason',trim(cmd->>'reason')) where id=1;
   else
     if cardinality(winners)=1 then winner:=winners[1]; else select (decision->>'winner_id')::uuid into winner from costume_contest where id=1; end if;
     if not coalesce(winner=any(winners),false) then raise exception 'กรุณาบันทึกคำชี้ขาด'; end if;
     update costume_contest set phase='finalized',decision=coalesce(decision,'{}')||jsonb_build_object('winner_id',winner) where id=1;
   end if;
 else raise exception 'ไม่รู้จักคำสั่ง';
 end case;
 update costume_contest set updated_at=now() where id=1;
 if act in ('phase','finalists','decision','finalize') then insert into costume_audit(action,payload) values(act,cmd); end if;
end $$;
