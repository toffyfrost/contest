-- Only the server may read translations. Keys are SHA-256 digests of public Thai lines.
begin;
create table if not exists public.content_translations (
  source_hash text not null check (source_hash ~ '^[0-9a-f]{64}$'),
  lang text not null check (lang in ('en','my')),
  translation text not null check (length(trim(translation)) between 1 and 5000),
  primary key (source_hash, lang)
);
alter table public.content_translations enable row level security;
revoke all on public.content_translations from public, anon, authenticated;
grant select, insert, update on public.content_translations to service_role;
commit;
