begin;
alter table public.content_translations drop constraint if exists content_translations_lang_check;
alter table public.content_translations add constraint content_translations_lang_check check (lang in ('en','my','th'));
commit;
