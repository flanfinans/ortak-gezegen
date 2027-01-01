-- istanbul-11.sql'i geri alır: haber verme durur, kanal kapanır, oyun istanbul-10.sql'deki haline döner. HİÇBİR KAYIT SİLİNMEZ; süren maç etkilenmez.
-- Panel bunu kendisi anlar ve sorarak çalışmaya devam eder. Tek başına yeter.
begin;
do $$
declare d text; f text; t record;
begin
  if to_regproc('public.ortak_istanbul_canli_bak_10') is null then raise exception 'istanbul-11.sql çalışmamış; yapılacak bir şey yok.'; end if;
  for t in select c.relname from pg_trigger g join pg_class c on c.oid = g.tgrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and g.tgname = 'zz_ortak_istanbul_haber' loop
    execute format('drop trigger zz_ortak_istanbul_haber on public.%I', t.relname);
  end loop;
  foreach f in array array['canli_bak','canli_cevap','tahta_yaz'] loop
    select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ortak_istanbul_' || f || '_10';
    execute replace(d, 'FUNCTION public.ortak_istanbul_' || f || '_10(', 'FUNCTION public.ortak_istanbul_' || f || '(');
  end loop;
  if to_regclass('realtime.messages') is not null then execute 'drop policy if exists "istanbul anlik kanal" on realtime.messages'; end if;
end $$;
revoke execute on function public.ortak_istanbul_imza(bigint), public.ortak_istanbul_ses() from public, anon, authenticated;
commit;
select 'geri alındı' as sonuc;
