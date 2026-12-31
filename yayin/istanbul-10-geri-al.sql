-- istanbul-10.sql'i geri alır: oyun istanbul-9.sql'deki haline döner. HİÇBİR KAYIT SİLİNMEZ; süren maç, bağlantılar ve yazılmış puanlar kaybolmaz.
-- "Oyuncuları değiştir" ile çevrilmiş setler çevrilmiş kalır. Oyuncular oyunda bir kez yeniden sorulabilir. Tek başına yeter.
begin;
do $$
declare d text; f text;
begin
  if to_regproc('public.ortak_istanbul_oto_is_9') is null then raise exception 'istanbul-10.sql çalışmamış; yapılacak bir şey yok.'; end if;
  foreach f in array array['oto_yer','oto_yaz','oto_is','canli_cevap','kam_mac'] loop
    select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ortak_istanbul_' || f || '_9';
    execute replace(d, 'FUNCTION public.ortak_istanbul_' || f || '_9(', 'FUNCTION public.ortak_istanbul_' || f || '(');
  end loop;
  update public.ortak_istanbul_oto set soru = null, bekle = null where tek;
end $$;
commit;
select 'geri alındı' as sonuc;
