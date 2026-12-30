-- istanbul-9.sql'i geri alır: oyun istanbul-8.sql'deki haline döner. HİÇBİR KAYIT SİLİNMEZ; süren maç, seyirci seçimleri ve sohbet kaybolmaz.
-- Bitmesi beklenen ("Maçı bitir"e basılmış, 10 saniyesi dolmamış) maç sürer. Tek başına yeter.
-- Yarıda bitmiş maçların kayıtları ortak_istanbul_yarim tablosunda kilitli durur; istanbul-9.sql yeniden çalışınca geçmişte yine görünür.
begin;
do $$
declare d text; f text;
begin
  if to_regproc('public.ortak_istanbul_izle_sec_8') is null then raise exception 'istanbul-9.sql çalışmamış; yapılacak bir şey yok.'; end if;
  update public.ortak_istanbul_canli set bek = null, surum = surum + 1 where bek->'kesin' = 'true'::jsonb;
  foreach f in array array['izle_sec','izle_bak','davet_yay','hamle_denetle','canli_son','canli_yaz_4','canli_cevap','kam_mac'] loop
    select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ortak_istanbul_' || f || '_8';
    execute replace(d, 'FUNCTION public.ortak_istanbul_' || f || '_8(', 'FUNCTION public.ortak_istanbul_' || f || '(');
  end loop;
end $$;
commit;
select 'geri alındı' as sonuc;
