-- ชิงช้าสวรรค์คอนเทสต์ : Supabase schema
-- Run once in Supabase Dashboard > SQL Editor.
-- All reads/writes go through the Next.js server with the service-role key.
-- The browser (anon key) can only read `stage_state`, for realtime pulses.

create extension if not exists pgcrypto;

create table if not exists members (
  line_user_id text primary key,
  name text not null default '',
  picture text,
  role text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
alter table members enable row level security;

create table if not exists events (
  id int primary key default 1 check (id = 1),
  name text not null default 'ชิงช้าสวรรค์คอนเทสต์',
  tagline text not null default '',
  description text not null default '',
  rules text not null default '',
  venue text not null default '',
  event_date date,
  register_deadline date,
  poster_url text,
  poster_url_en text,
  poster_url_my text,
  prizes text not null default '',
  contact text not null default '',
  min_members int not null default 3,
  registration_open boolean not null default true,
  show_board boolean not null default false,
  act_minutes_min int not null default 5,
  act_minutes_max int not null default 7,
  mc_key text not null default encode(gen_random_bytes(8), 'hex')
);

create table if not exists criteria (
  id uuid primary key default gen_random_uuid(),
  sort int not null default 0,
  name text not null,
  max_score int not null check (max_score > 0),
  description text not null default ''
);

create table if not exists judges (
  id uuid primary key default gen_random_uuid(),
  sort int not null default 0,
  name text not null,
  title text not null default '',
  photo_url text,
  invite_code text not null unique,
  line_user_id text unique,
  line_name text
);

create table if not exists teams (
  id uuid primary key default gen_random_uuid(),
  line_user_id text not null unique,
  name text not null,
  photo_url text,
  bio text not null default '',
  act_title text not null default '',
  act_desc text not null default '',
  member_count int not null default 0,
  members text not null default '',
  lead_name text not null default '',
  lead_phone text not null default '',
  lead_line text not null default '',
  department text not null default '',
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  perform_order int,
  created_at timestamptz not null default now()
);

create table if not exists scores (
  team_id uuid not null references teams(id) on delete cascade,
  judge_id uuid not null references judges(id) on delete cascade,
  criterion_id uuid not null references criteria(id) on delete cascade,
  value numeric(5,1) not null check (value >= 0),
  primary key (team_id, judge_id, criterion_id)
);

create table if not exists submissions (
  team_id uuid not null references teams(id) on delete cascade,
  judge_id uuid not null references judges(id) on delete cascade,
  submitted_at timestamptz not null default now(),
  primary key (team_id, judge_id)
);

create table if not exists stage_state (
  id int primary key default 1 check (id = 1),
  current_team_id uuid references teams(id) on delete set null,
  phase text not null default 'idle' check (phase in ('idle','scoring','closed','finished')),
  started_at timestamptz,
  pulse bigint not null default 0
);

-- Row Level Security: lock everything; the server uses the service role.
alter table events enable row level security;
alter table criteria enable row level security;
alter table judges enable row level security;
alter table teams enable row level security;
alter table scores enable row level security;
alter table submissions enable row level security;
alter table stage_state enable row level security;

drop policy if exists "stage readable" on stage_state;
create policy "stage readable" on stage_state for select to anon, authenticated using (true);

-- Realtime: broadcast stage_state changes (the pulse) to live screens.
do $$ begin
  alter publication supabase_realtime add table stage_state;
exception when duplicate_object then null; end $$;

-- Public image bucket (uploads happen server-side only).
insert into storage.buckets (id, name, public) values ('media', 'media', true)
on conflict (id) do nothing;

-- Seed
insert into events (id, name, tagline, description, rules, event_date, register_deadline, prizes, contact)
values (
  1,
  'ชิงช้าสวรรค์คอนเทสต์',
  'ประกวดการแสดงโชว์ ชิงเงินรางวัลรวม 6,000 บาท',
  'การประกวดการแสดงในงานเลี้ยงปีใหม่ของพนักงาน ธีม "งานวัดย้อนยุค"',
  E'ทีมละ 3 คนขึ้นไป\nแนวการแสดงอิสระในสไตล์งานวัดย้อนยุค\nเวลาแสดงทีมละ 5–7 นาที\nส่งไฟล์เพลงให้ฝ่ายการตลาดภายใน 21 ธันวาคม 2569\nผลการตัดสินของกรรมการถือเป็นที่สิ้นสุด',
  '2026-12-24',
  '2026-12-20',
  E'ชนะเลิศ 3,000 บาท\nรองชนะเลิศอันดับ 1 2,000 บาท\nรองชนะเลิศอันดับ 2 1,000 บาท',
  'ฝ่ายการตลาด'
) on conflict (id) do nothing;

insert into stage_state (id) values (1) on conflict (id) do nothing;

insert into criteria (sort, name, max_score, description)
select * from (values
  (1, 'ความสนุกสนานและเอ็นเตอร์เทน', 40, E'สร้างรอยยิ้ม เสียงหัวเราะ และความคึกคักให้ผู้ชม\nจังหวะการแสดงน่าติดตาม ไม่น่าเบื่อ มีส่วนร่วมกับคนดู/กรรมการ\nความมั่นใจและอินเนอร์ของนักแสดงบนเวที'),
  (2, 'ความพร้อมเพรียงและความคิดสร้างสรรค์', 30, E'จังหวะการเต้น การร้อง หรือการรับ-ส่งมุกสอดคล้องกัน ซ้อมมาดี\nไอเดียการนำเสนอแปลกใหม่ น่าสนใจ มีลูกเล่นหรือการหักมุมที่คาดไม่ถึง'),
  (3, 'เครื่องแต่งกายและพร็อพตรงธีมงานวัด', 20, E'การแต่งกายเข้ากับธีม "งานวัดย้อนยุค"\nการใช้อุปกรณ์ประกอบฉาก (Props) เสริมการแสดงได้อย่างสร้างสรรค์และปลอดภัย'),
  (4, 'การรักษาเวลาในการแสดง (5–7 นาที)', 10, 'แสดงจบภายในเวลาที่กำหนด')
) v(sort, name, max_score, description)
where not exists (select 1 from criteria);
