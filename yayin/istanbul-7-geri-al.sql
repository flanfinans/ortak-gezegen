-- istanbul-7.sql'i geri alır: oyun istanbul-6.sql'deki haline döner. HİÇBİR KAYIT SİLİNMEZ; süren maç kaybolmaz, eklentiler bağlı kalır.
-- Uzun ve emojili eski mesajlar sohbette durur (tablo sınırı 120'de kalır). Tek başına yeter.
begin;
do $$
declare d text; f text;
begin
  if to_regproc('public.ortak_istanbul_davet_yay_6') is null then raise exception 'istanbul-7.sql çalışmamış; yapılacak bir şey yok.'; end if;
  foreach f in array array['oto_sade','canli_yaz_4','canli_cevap','davet_yay','mesaj_nedeni'] loop
    select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ortak_istanbul_' || f || '_6';
    execute replace(d, 'FUNCTION public.ortak_istanbul_' || f || '_6(', 'FUNCTION public.ortak_istanbul_' || f || '(');
  end loop;
end $$;
revoke all on function public.ortak_istanbul_oto_sade(jsonb), public.ortak_istanbul_canli_yaz_4(bigint, int, text, jsonb), public.ortak_istanbul_canli_cevap(public.ortak_istanbul_canli), public.ortak_istanbul_davet_yay(jsonb), public.ortak_istanbul_mesaj_nedeni(text) from public, anon, authenticated;
grant execute on function public.ortak_istanbul_davet_yay(jsonb) to authenticated;
commit;
select 'geri alındı' as sonuc;
