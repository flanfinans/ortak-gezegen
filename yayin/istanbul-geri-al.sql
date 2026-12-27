-- İstanbul oyununu ortak alanda kapatır. HİÇBİR KAYIT SİLİNMEZ: tablolar yeniden adlandırılır ve erişime kapatılır.
-- Sonrasında paneller tabloyu okuyamaz; modül "Panel güncellemesi gerekiyor" der, gezegen ve dart aynen çalışır
-- (panel en geç 1 dakikada fark eder). Açık izleyici davetleri de hemen kapanır. Dart kayıtlarına dokunmaz (yalnız istanbul-2.sql'in seri tetikleyicisi ile istanbul-4.sql'in değişiklik kaydı tetikleyicisi kalkar).
-- Yeniden açmak: kapatılan tabloların adından "_kapali_..." ekini kaldır ve yayin/istanbul.sql'i, ardından yayin/istanbul-2.sql'i çalıştır (izinleri kurar); -3 ve -4 de çalışmışsa onları da sırayla.
--
-- Yalnız izleyici sayfasını kapatmak (oyun sürsün) için bu dosya yerine şu iki satır yeter:
--   update public.ortak_istanbul_davetler set iptal = true where not iptal;
--   revoke execute on function public.ortak_istanbul_izle_bak(text, text), public.ortak_istanbul_izle_sec(text, text, text, text) from anon, authenticated;
-- Yalnız ortak canlı maçı kapatmak (oyun ve tek ekranlı maç sürsün):
--   revoke execute on function public.ortak_istanbul_canli_ac(int, text, int), public.ortak_istanbul_canli_bak(int, boolean), public.ortak_istanbul_canli_yaz(bigint, int, text, jsonb) from authenticated;
-- Yanlış bir şehir olayını etkisiz yapmak: satır silinmez; Ferhat'ın onayıyla yuzde = 100 yapılır.

begin;

drop trigger if exists zz_ortak_istanbul_seri_gecis on public.ortak_dart_maclar;
drop trigger if exists aa_ortak_istanbul_deneme_yazilmaz on public.ortak_dart_maclar;
drop trigger if exists zz_ortak_istanbul_dart_izle on public.ortak_dart_maclar;
drop trigger if exists zz_ortak_istanbul_dart_izle on public.ortak_dart_seriler;

do $$
declare ek text := '_kapali_' || to_char(clock_timestamp(), 'YYYYMMDD_HH24MI'); t text; f record; n int := 0;
begin
  for f in select p.oid::regprocedure as ad from pg_proc p join pg_namespace s on s.oid = p.pronamespace
            where s.nspname = 'public' and p.proname like 'ortak\_istanbul\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.ad);
  end loop;
  for t in select c.tablename from pg_tables c where c.schemaname = 'public' and c.tablename like 'ortak\_istanbul\_%' and c.tablename not like '%\_kapali\_%' order by 1 loop
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('alter table public.%I rename to %I', t, t || ek);
    n := n + 1; raise notice 'Tablo % adıyla saklandı.', t || ek;
  end loop;
  if n = 0 then raise exception 'İstanbul tabloları yok; yapılacak bir şey yok.'; end if;
end $$;

commit;
