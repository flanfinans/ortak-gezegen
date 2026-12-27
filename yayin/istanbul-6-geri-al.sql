-- istanbul-6.sql'i geri alır: oyun istanbul-5.sql'deki haline döner. HİÇBİR KAYIT SİLİNMEZ; süren maç kaybolmaz, eklentiler bağlı kalır.
-- Tek başına yeter.
begin;
do $$
declare d text; f text;
begin
  if to_regproc('public.ortak_istanbul_oto_is_5') is null then raise exception 'istanbul-6.sql çalışmamış; yapılacak bir şey yok.'; end if;
  foreach f in array array['oto_sade','oto_yaz','oto_is','canli_cevap'] loop
    select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ortak_istanbul_' || f || '_5';
    execute replace(d, 'public.ortak_istanbul_' || f || '_5(', 'public.ortak_istanbul_' || f || '(');
  end loop;
end $$;
drop trigger if exists aa_ortak_istanbul_deneme_yazilmaz on public.ortak_dart_maclar;
drop trigger if exists aa_ortak_istanbul_deneme_yazilmaz on public.ortak_istanbul_hamleler;
drop trigger if exists aa_ortak_istanbul_deneme_yazilmaz on public.ortak_istanbul_davetler;
revoke all on function public.ortak_istanbul_oto_yaz(text, jsonb, boolean), public.ortak_istanbul_oto_is(text, jsonb), public.ortak_istanbul_oto_sade(jsonb), public.ortak_istanbul_canli_cevap(public.ortak_istanbul_canli) from public, anon, authenticated;
grant execute on function public.ortak_istanbul_oto_yaz(text, jsonb, boolean) to anon, authenticated;
commit;
select 'geri alındı' as sonuc;
