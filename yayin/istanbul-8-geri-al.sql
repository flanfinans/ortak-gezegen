-- istanbul-8.sql'i geri alır: oyun istanbul-7.sql'deki haline döner. HİÇBİR KAYIT SİLİNMEZ; kamera listesi kilitli olarak durur, süren maç kaybolmaz.
-- Kameraların hiçbiri artık yayın yapamaz. Tek başına yeter.
begin;
do $$
declare d text; f text;
begin
  if to_regproc('public.ortak_istanbul_canli_yaz_7') is null then raise exception 'istanbul-8.sql çalışmamış; yapılacak bir şey yok.'; end if;
  foreach f in array array['canli_yaz','canli_cevap'] loop
    select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ortak_istanbul_' || f || '_7';
    execute replace(d, 'FUNCTION public.ortak_istanbul_' || f || '_7(', 'FUNCTION public.ortak_istanbul_' || f || '(');
  end loop;
end $$;
revoke all on function public.ortak_istanbul_kam_cihaz(text, text, jsonb), public.ortak_istanbul_kam_oyuncu(text), public.ortak_istanbul_kam_is(jsonb) from public, anon, authenticated;
revoke all on function public.ortak_istanbul_canli_yaz(bigint, int, text, jsonb), public.ortak_istanbul_canli_cevap(public.ortak_istanbul_canli) from public, anon, authenticated;
grant execute on function public.ortak_istanbul_canli_yaz(bigint, int, text, jsonb) to authenticated;
commit;
select 'geri alındı' as sonuc;
