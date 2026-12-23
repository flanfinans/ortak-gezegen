-- İstanbul oyununu ortak alanda kapatır. HİÇBİR KAYIT SİLİNMEZ: tablo yeniden adlandırılır ve erişime kapatılır.
-- Sonrasında paneller tabloyu okuyamaz; modül "Panel güncellemesi gerekiyor" der, gezegen ve dart aynen çalışır
-- (panel en geç 1 dakikada fark eder). Dart tablolarına dokunmaz.
-- Yeniden açmak: kapatılan tablonun adını ortak_istanbul_hamleler yap ve yayin/istanbul.sql'i çalıştır (izinleri kurar).

begin;

do $$
declare yeni text := 'ortak_istanbul_hamleler_kapali_' || to_char(clock_timestamp(), 'YYYYMMDD_HH24MI');
begin
  if to_regclass('public.ortak_istanbul_hamleler') is null then
    raise exception 'ortak_istanbul_hamleler tablosu yok; yapılacak bir şey yok.';
  end if;
  execute 'revoke all on public.ortak_istanbul_hamleler from public, anon, authenticated';
  execute format('alter table public.ortak_istanbul_hamleler rename to %I', yeni);
  raise notice 'Tablo % adıyla saklandı.', yeni;
end $$;

commit;
