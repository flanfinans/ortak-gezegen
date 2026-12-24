
-- Kurulum sonucu (yalnız okur)
select
  (select count(*) from pg_tables where schemaname = 'public' and tablename like 'ortak\_istanbul\_%' and rowsecurity) as "tablo (6 olmali)",
  (select string_agg(lower(ad::text), ', ' order by lower(ad::text)) from public.ortak_taraflar) as "taraflar (ferhat, volkan olmali)",
  (select string_agg(p.proname, ', ' order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'ortak\_istanbul\_%' and has_function_privilege('anon', p.oid, 'execute')) as "disariya acik (izle_bak, izle_sec olmali)";
