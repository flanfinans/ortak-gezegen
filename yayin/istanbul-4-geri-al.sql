-- istanbul-4.sql'i geri alır. HİÇBİR KAYIT SİLİNMEZ: sohbet, değişiklik kaydı ve yedek tabloları kilitli olarak durur.
-- Sıra: önce bu dosya, ardından yayin/istanbul-2.sql, ardından yayin/istanbul-3.sql (eski işlevleri geri kurarlar).
-- Süren set varsa kaybolmaz; yalnız 6 saat dokunulmazsa eskisi gibi kendiliğinden kapanır.
begin;
drop trigger if exists zz_ortak_istanbul_dart_izle on public.ortak_dart_maclar;
drop trigger if exists zz_ortak_istanbul_dart_izle on public.ortak_dart_seriler;
drop trigger if exists zz_ortak_istanbul_hamle_izle on public.ortak_istanbul_hamleler;
drop trigger if exists ortak_istanbul_sohbete_yaz on public.ortak_istanbul_mesajlar;
commit;
