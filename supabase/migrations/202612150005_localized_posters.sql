begin;
alter table public.events
  add column if not exists poster_url_en text,
  add column if not exists poster_url_my text;
commit;
