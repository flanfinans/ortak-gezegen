-- YALNIZ OKUR, hiçbir şeyi değiştirmez. istanbul-10.sql'in sonundaki listenin aynısı; istenirse yayından önce tek başına çalıştırılır (Supabase, SQL Editor).
-- Son iki günün maçları: deneme olanlar geçmişe, ödüle ya da para hesabına girmiş mi? YALNIZ OKUR
select 'tamam' as sonuc, null::text as basladi, null::text as skor, 'yalnız bakıldı'::text as hal
union all (
  select 'maç', to_char(q.b at time zone 'Europe/Istanbul', 'DD.MM HH24:MI'), q.skor, q.hal from (
    select d.baslangic as b, format('Ferhat %s - %s Volkan', d.skor1, d.skor2) as skor, 'GEÇMİŞTE: seriye, ödüle ve para hesabına sayılıyor' as hal
      from public.ortak_dart_maclar d where d.silindi is not true and d.baslangic > now() - interval '2 days'
    union all
    select to_timestamp(m.baslangic / 1000.0), format('Ferhat %s - %s Volkan', h.x->>'s1', h.x->>'s2'),
        case when exists (select 1 from public.ortak_istanbul_yarim y where y.b = m.baslangic) then 'yarım skor listesinde: seriye, ödüle ve paraya sayılmıyor' when m.durum = 'birakildi' then 'kaydedilmeden kapatıldı' else 'kapatılmamış: ' || m.durum end
      from public.ortak_istanbul_canli m cross join lateral (select public.ortak_istanbul_canli_hesap(m.baslayan, m.e) as x) h
      where m.durum <> 'kaydedildi' and m.baslangic > (extract(epoch from now()) * 1000)::bigint - 172800000 and not exists (select 1 from public.ortak_dart_maclar d where public.ortak_istanbul_ms(d.baslangic) = m.baslangic and d.silindi is not true)
    union all
    select to_timestamp(z.bas / 1000.0), '', 'Deneme maçı ekranı: hiçbir yere kaydedilmez' from public.ortak_istanbul_oto_baslar z where z.bas > (extract(epoch from now()) * 1000)::bigint - 172800000
  ) q order by q.b desc limit 20
);
