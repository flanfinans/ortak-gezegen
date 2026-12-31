-- İstanbul oyunu · onuncu yayın: Autodarts'taki oyuncu doğru kişiye yazılır.
--   1. Kim kim: önce Autodarts hesabı, yoksa ad (büyük küçük harf, Türkçe harf, boşluk fark etmez). Sıra, ilk atan ya da listedeki yer hiçbir şey anlatmaz.
--   2. Tanınmayan ya da benzer iki ad: tahmin edilmez, oyunda bir kez sorulur. Bu arada gelen oklar saklanır, cevap gelince doğru kişiye işlenir.
--   3. "Oyuncuları değiştir": o maçta yazılmış puanlar öbür kişiye geçer; set kaydedildiyse dart kaydı ve dökümü de. Seri, para ve ödül zaten kayıttan hesaplanır.
--   4. Kamera da sırayı Autodarts'ın gösterdiğinden bilir.
--   Eski eşlemeler bir kez sıfırlanır (yedeği alınır): yanlış cevaplanmış olabilir. Adları belli olanlar kendiliğinden bulunur.
-- Yerelde sınandı: npm run dene:sql ve npm run dene:sql:kamera
-- Önce yayin/istanbul.sql, -2, -3, -4, -5, -6, -7, -8 ve -9 çalışmış olmalı. İkinci kez çalıştırmak zarar vermez.
-- SÜREN SET VARKEN ÇALIŞMAZ (kendisi durur, hiçbir şey değişmez).
-- DİKKAT: önceki dosyalardan biri sonradan yeniden çalıştırılırsa bu dosya da ardından yine çalıştırılır.
-- Geri alma: yayin/istanbul-10-geri-al.sql. Hiçbir kayıt silinmez.
--
-- Kuralların aslı src/ortak/istanbul/oto.ts (OtoOda) ve canli.ts (cevrilir, cevir); inceleme/sql-dene.mjs ikisini karşılaştırır.

begin;

do $$ begin
  if to_regclass('public.ortak_istanbul_yarim') is null then raise exception 'Önce yayin/istanbul-9.sql çalıştırılmalı.'; end if;
  if exists (select 1 from public.ortak_istanbul_canli c where c.durum in ('suruyor','bitti','kaydediliyor') and jsonb_array_length(c.e) > 0
              and (extract(epoch from clock_timestamp()) * 1000)::bigint - c.guncel < 21600000) then
    raise exception 'Süren bir set var. Set bitip kaydedilince yeniden çalıştır; şimdi hiçbir şey değişmedi.';
  end if;
end $$;

-- ============================ 1. YEDEK VE SÜTUN ============================
do $$ begin
  if to_regclass('public.ortak_yedek_10_istanbul_oto') is null then
    create table public.ortak_yedek_10_istanbul_oto as table public.ortak_istanbul_oto;
    alter table public.ortak_yedek_10_istanbul_oto enable row level security; revoke all on public.ortak_yedek_10_istanbul_oto from public, anon, authenticated;
  end if;
end $$;
-- Sorunun cevabını bekleyen maçın son hali ve onu yollayan bilgisayar: {kare, id}
alter table public.ortak_istanbul_oto add column if not exists bekle jsonb check (octet_length(bekle::text) <= 9200);

-- ============================ 2. KİM KİM ============================
-- Adın karşılaştırılan hali. Karşılığı src/ortak/istanbul/autodarts.ts → adSade
create or replace function public.ortak_istanbul_oto_ad_sade(p text) returns text language sql immutable set search_path = ''
as $$ select regexp_replace(translate(normalize(p, NFD), 'ABCDEFGHIJKLMNOPQRSTUVWXYZı', 'abcdefghijklmnopqrstuvwxyzi'), '[^a-z0-9]', '', 'g') $$;
-- Addan oyuncu: 1 Ferhat, 2 Volkan; ikisi de geçiyorsa ya da hiçbiri geçmiyorsa null
create or replace function public.ortak_istanbul_oto_ad_no(p text) returns int language sql immutable set search_path = ''
as $$ select case when (q.s like '%ferhat%') = (q.s like '%volkan%') then null when q.s like '%ferhat%' then 1 else 2 end from (select public.ortak_istanbul_oto_ad_sade(p) as s) q $$;
-- Önce hesap, yoksa ad. O kişinin başka bir hesabı zaten biliniyorsa yalnız adı benzeyen yeni hesap sorulur
create or replace function public.ortak_istanbul_oto_no(p_kim jsonb, p_kisi jsonb) returns int language sql immutable set search_path = ''
as $$ select case when p_kim->(p_kisi->>'k') is not null then (p_kim->>(p_kisi->>'k'))::int
    when left(p_kisi->>'k', 1) = 'u' and exists (select 1 from jsonb_each(p_kim) q(k, n) where left(q.k, 1) = 'u' and q.n = to_jsonb(a.n)) then null else a.n end
  from (select public.ortak_istanbul_oto_ad_no(p_kisi->>'ad') as n) a $$;

-- Dokuzuncu yayının halleri yanda durur (…_9): geri alma bunları yerine koyar
do $$
declare d text; f text;
begin
  if to_regproc('public.ortak_istanbul_oto_is_9') is null then
    foreach f in array array['oto_yer','oto_yaz','oto_is','canli_cevap','kam_mac'] loop
      select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ortak_istanbul_' || f;
      execute replace(d, 'FUNCTION public.ortak_istanbul_' || f || '(', 'FUNCTION public.ortak_istanbul_' || f || '_9(');
    end loop;
    update public.ortak_istanbul_oto set kim = '{}', degil = '[]', kare = null, no = no + 1, soru = null, bekle = null where tek;   -- yalnız ilk kurulumda
  end if;
end $$;

create or replace function public.ortak_istanbul_oto_yer(p_kim jsonb, p_kisi jsonb) returns jsonb language sql immutable set search_path = ''
as $$ select case when q.x is not null and q.z is not null and q.x <> q.z then jsonb_build_array(q.x, q.z) end
  from (select public.ortak_istanbul_oto_no(p_kim, p_kisi->0) as x, public.ortak_istanbul_oto_no(p_kim, p_kisi->1) as z) q $$;
-- Eldeki karenin oyuncuları; o maç için elle çevrildiyse çevrilmiş hali
create or replace function public.ortak_istanbul_oto_yeri(o public.ortak_istanbul_oto) returns jsonb language sql immutable set search_path = ''
as $$ select case when o.kare is null then null when o.maclar->(o.kare->>'am')->'ters' = 'true'::jsonb and jsonb_typeof(q.y) = 'array' then jsonb_build_array(q.y->1, q.y->0) else q.y end
  from (select public.ortak_istanbul_oto_yer(o.kim, o.kare->'kisi') as y) q $$;
-- Deneme maçında yalnız biri tanındıysa öbürü karşısına oturur; ikisi de tanınmadıysa null, o cihazda sorulur
create or replace function public.ortak_istanbul_oto_deneme_yer(p_kim jsonb, p_kisi jsonb) returns jsonb language sql immutable set search_path = ''
as $$ select case when q.x is not null and q.z is not null then case when q.x <> q.z then jsonb_build_array(q.x, q.z) end when q.x is not null then jsonb_build_array(q.x, 3 - q.x) when q.z is not null then jsonb_build_array(3 - q.z, q.z) end
  from (select public.ortak_istanbul_oto_no(p_kim, p_kisi->0) as x, public.ortak_istanbul_oto_no(p_kim, p_kisi->1) as z) q $$;
-- İki adın ikisi de aynıysa hangisinin sorulduğu ne yaptığından anlatılır: ilk leg'e başlayan ya da şu an atan
create or replace function public.ortak_istanbul_oto_soru_yeri(k jsonb) returns jsonb language sql immutable set search_path = ''
as $$ select case when k is null or public.ortak_istanbul_oto_ad_sade(k->'kisi'->0->>'ad') <> public.ortak_istanbul_oto_ad_sade(k->'kisi'->1->>'ad') then null
    when jsonb_array_length(k->'l') = 1 and not k->'l'->0 ? 'g' then jsonb_build_object('i', k->'l'->0->'s', 'ne', 'ilk') when jsonb_typeof(k->'c') = 'object' then jsonb_build_object('i', k->'c'->'p', 'ne', 'sira') end $$;
-- Maç ilk kez görülüyor: skor öbür bilgisayardan alınırken ya da oyuncular sorulurken de not edilir, biten leg kaybolmaz
create or replace function public.ortak_istanbul_oto_mac_not(p jsonb, k jsonb, p_an bigint) returns jsonb language plpgsql immutable set search_path = ''
as $$ begin
  if p ? (k->>'am') then return p; end if; p := p || jsonb_build_object(k->>'am', jsonb_build_object('ilk', p_an, 'on', public.ortak_istanbul_oto_biten(k)));
  while (select count(*) from jsonb_object_keys(p)) > 40 loop p := p - (select z.ad from jsonb_each(p) z(ad, v) order by (z.v->>'ilk')::bigint, z.ad limit 1); end loop;
  return p;
end $$;

-- ============================ 3. EKLENTİNİN TEK KAPISI ============================
create or replace function public.ortak_istanbul_oto_yaz(p_anahtar text, p_veri jsonb, p_yokla boolean default false) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
declare an_ bigint := public.ortak_istanbul_simdi(); b public.ortak_istanbul_oto_bag; t public.ortak_istanbul_oto; k jsonb; yer jsonb; h text; i int; yeni boolean; o_son bigint; oteki boolean; soz text := public.ortak_istanbul_oto_soz(p_veri); dn public.ortak_istanbul_oto_deneme;
begin
  if p_anahtar is null or p_anahtar !~ '^[0-9a-f]{32}$' then return '{"ok":false,"neden":"anahtar"}'; end if;
  update public.ortak_istanbul_oto_bag x set son = an_ where x.ozet = public.ortak_istanbul_ozet(p_anahtar) and x.kaldirildi is null returning * into b;
  if not found then return '{"ok":false,"neden":"anahtar"}'; end if;
  select * into t from public.ortak_istanbul_oto x where x.tek for update;
  if not t.acik then return '{"ok":false,"neden":"kapali"}'; end if;
  if soz = 'kapandi' then   -- bu bilgisayarda açık Autodarts sayfası kalmadı: yerini öbür bilgisayar hemen alabilir
    update public.ortak_istanbul_oto_bag set sayfa = 0 where id = b.id; update public.ortak_istanbul_oto set sahip = case when t.sahip = b.id then 0 else t.sahip end where tek;
    perform public.ortak_istanbul_oto_sebep(null, b.id, an_); return '{"ok":true}';
  end if;
  update public.ortak_istanbul_oto_bag set sayfa = an_ where id = b.id; dn := public.ortak_istanbul_oto_denemesi(b.kim, an_);
  if soz is not null then   -- bos: "bizim maçımız değil" denmiş hiçbir çift yok, eklenti susturduğu maçı yeniden yollayabilir
    perform public.ortak_istanbul_oto_sebep(soz, b.id, an_);
    return '{"ok":true}'::jsonb || case when soz = 'bot' and dn.kim is not null then '{"deneme":true}'::jsonb when soz = 'baska' and t.degil = '[]'::jsonb then '{"bos":true}'::jsonb else '{}'::jsonb end;
  end if;
  if p_veri is null or jsonb_typeof(p_veri) = 'null' then perform public.ortak_istanbul_oto_sebep(null, b.id, an_); return '{"ok":true,"bizim":null}'; end if;
  k := public.ortak_istanbul_oto_sade(p_veri); if k is null then return '{"ok":false,"neden":"gecersiz"}'; end if;
  if dn.kim is not null then   -- deneme açıkken bu bilgisayardan gelen hiçbir şey gerçek skora karışmaz
    update public.ortak_istanbul_oto_deneme x set kare = k, no = x.no + 1 where x.kim = b.kim and x.kare is distinct from k; perform public.ortak_istanbul_oto_sebep(null, b.id, an_); return '{"ok":true,"deneme":true}';
  end if;
  if k ? 'bot' then perform public.ortak_istanbul_oto_sebep('bot', b.id, an_); return '{"ok":true}'; end if;   -- bota karşı oynanan maç gerçek skora girmez
  if t.degil ? ((k->'kisi'->0->>'k') || '|' || (k->'kisi'->1->>'k')) or t.degil ? ((k->'kisi'->1->>'k') || '|' || (k->'kisi'->0->>'k')) then perform public.ortak_istanbul_oto_sebep('baska', b.id, an_); return '{"ok":true,"bizim":false}'; end if;
  perform public.ortak_istanbul_oto_sebep(null, b.id, an_); yer := public.ortak_istanbul_oto_yer(t.kim, k->'kisi');
  select x.son into o_son from public.ortak_istanbul_oto_bag x where x.id = t.sahip and x.id <> b.id and x.kaldirildi is null; oteki := found and an_ - o_son < 45000;
  if yer is null then
    if oteki then return '{"ok":true,"bizim":null}'; end if;   -- öbür bilgisayardan bizim maç akıyor: tanınmayan maç onu bölmez
    update public.ortak_istanbul_oto set maclar = public.ortak_istanbul_oto_mac_not(t.maclar, k, an_), soru = k->'kisi', soru_an = an_, bekle = jsonb_build_object('kare', k, 'id', b.id) where tek; return '{"ok":true,"bizim":null}';   -- puan yazılmaz, sorulur; oklar kenarda bekler
  end if;
  for i in 0..1 loop   -- adından tanınan hesap bundan sonra kimliğiyle bilinir: adını değiştirse de
    h := k->'kisi'->i->>'k'; if left(h, 1) = 'u' and not t.kim ? h then t.kim := t.kim || jsonb_build_object(h, yer->i); end if;
  end loop;
  t.maclar := public.ortak_istanbul_oto_mac_not(t.maclar, k, an_);
  if oteki and (coalesce(p_yokla, false) or an_ - t.deg < 15000) then
    update public.ortak_istanbul_oto set soru = null, bekle = null, kim = t.kim, maclar = t.maclar where tek; return '{"ok":true,"bizim":true,"oteki":true}';
  end if;
  yeni := k is distinct from t.kare;
  update public.ortak_istanbul_oto set soru = null, bekle = null, kim = t.kim, maclar = t.maclar, sahip = b.id, an = an_, kare = k, no = t.no + case when yeni then 1 else 0 end, deg = case when yeni then an_ else t.deg end where tek;
  return '{"ok":true,"bizim":true}';
end $$;

-- ============================ 4. OYUNCULARI DEĞİŞTİR ============================
-- Bu setin ödülü kullanılmış ya da serisi ödenmiş mi: öyleyse oyuncular artık değişmez
create or replace function public.ortak_istanbul_oto_odul(p_b bigint) returns boolean language sql stable set search_path = ''
as $$ select exists (select 1 from public.ortak_dart_maclar d where public.ortak_istanbul_ms(d.baslangic) = p_b and d.silindi is not true
    and (exists (select 1 from public.ortak_istanbul_hamleler h where h.tur not in ('dokum','ilk-oyun','mac-birakildi') and h.created_at > d.bitis) or exists (select 1 from public.ortak_dart_seriler s where s.id = d.seri_id and s.odendi))) $$;
-- Kaydedilmiş setin skoru, leg'leri alanlar ve dökümde leg'lere başlayanlar öbür kişiye geçer. Karşılığı src/ortak/istanbul/ek.ts → kayitCevir, dokumCevir
create or replace function public.ortak_istanbul_kayit_cevir(p_b bigint) returns void language plpgsql set search_path = ''
as $$
declare d public.ortak_dart_maclar; y public.ortak_dart_maclar;
begin
  for d in select * from public.ortak_dart_maclar x where public.ortak_istanbul_ms(x.baslangic) = p_b and x.silindi is not true for update loop
    y := jsonb_populate_record(d, jsonb_build_object('oyunlar', (select jsonb_agg(3 - (q.v #>> '{}')::int order by q.no) from jsonb_array_elements(to_jsonb(d)->'oyunlar') with ordinality q(v, no))));
    if exists (select 1 from pg_catalog.pg_attribute a where a.attrelid = 'public.ortak_dart_maclar'::regclass and a.attname = 'kazanan' and a.attgenerated <> '') then
      update public.ortak_dart_maclar x set skor1 = d.skor2, skor2 = d.skor1, oyunlar = y.oyunlar where x.id = d.id;
    else update public.ortak_dart_maclar x set skor1 = d.skor2, skor2 = d.skor1, oyunlar = y.oyunlar, kazanan = d.kaybeden, kaybeden = d.kazanan where x.id = d.id; end if;
    select * into y from public.ortak_dart_maclar x where x.id = d.id;   -- tablonun kendi kuralları başka bir şey yazdıysa hiçbiri değişmesin
    if y.skor1 is distinct from d.skor2 or y.skor2 is distinct from d.skor1 or y.kazanan is distinct from d.kaybeden or y.seri_id is distinct from d.seri_id then raise exception 'Dart kaydı değiştirilemedi; hiçbir şey değişmedi.'; end if;
  end loop;
  update public.ortak_istanbul_hamleler h set veri = jsonb_set(h.veri, '{l}', (select jsonb_agg(jsonb_set(q.v, '{0}', to_jsonb(3 - (q.v->>0)::int)) order by q.no) from jsonb_array_elements(h.veri->'l') with ordinality q(v, no)))
   where h.tur = 'dokum' and public.ortak_istanbul_ms(h.baslangic) = p_b and jsonb_typeof(h.veri->'l') = 'array' and jsonb_array_length(h.veri->'l') > 0;
end $$;
-- İstenen hal yazılır: iki kişi aynı anda basarsa iki kez dönmez. Kilit sırası hep aynı: canlı maç, sonra bağlantı
create or replace function public.ortak_istanbul_oto_degistir(p_o jsonb) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
declare an_ bigint; y jsonb; o public.ortak_istanbul_oto; c public.ortak_istanbul_canli; am text; x jsonb; yer jsonb; ilk int; a int; z int;
begin
  if public.ortak_istanbul_ben() is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  perform pg_advisory_xact_lock(hashtext('ortak_istanbul_canli')); perform public.ortak_istanbul_canli_son();
  select * into o from public.ortak_istanbul_oto q where q.tek for update; an_ := public.ortak_istanbul_simdi(); y := jsonb_build_object('simdi', an_, 'ek', true, 'ok', true);
  am := o.kare->>'am'; x := o.maclar->am; select * into c from public.ortak_istanbul_canli q order by q.id desc limit 1; if (x->>'mac')::bigint is distinct from c.id then c := null; end if;
  if c.id is not null then
    if c.durum = 'kaydediliyor' then return y || '{"ok":false,"neden":"mesgul"}'; elsif c.kapanis is not null and an_ - (c.kapanis->>'an')::bigint >= 86400000 then return y || '{"ok":false,"neden":"sure"}';
    elsif c.durum = 'kaydedildi' and public.ortak_istanbul_oto_odul(c.baslangic) then return y || '{"ok":false,"neden":"odul"}'; end if;
  end if;
  yer := case when o.acik then public.ortak_istanbul_oto_yeri(o) end;
  if yer is null or p_o->'k' is distinct from jsonb_build_array(o.kare->'kisi'->0->'k', o.kare->'kisi'->1->'k') or p_o->'n' is null or p_o->'n' not in ('[1,2]', '[2,1]') then return y || '{"ok":false,"neden":"gecersiz"}'; end if;
  ilk := (p_o->'n'->>0)::int; if (yer->>0)::int = ilk then return y; end if;
  a := public.ortak_istanbul_oto_ad_no(o.kare->'kisi'->0->>'ad'); z := public.ortak_istanbul_oto_ad_no(o.kare->'kisi'->1->>'ad');
  if a <> z and a <> ilk then   -- adları apaçık: yalnız bu maç için. Sonraki maçta adlarına bakılır
    if x is not null then x := case when (public.ortak_istanbul_oto_yer(o.kim, o.kare->'kisi')->>0)::int = ilk then x - 'ters' else x || '{"ters":true}' end; end if;
  else o.kim := o.kim || jsonb_build_object(o.kare->'kisi'->0->>'k', ilk, o.kare->'kisi'->1->>'k', 3 - ilk); x := x - 'ters'; end if;
  update public.ortak_istanbul_oto set kim = o.kim, maclar = case when x is null then maclar else jsonb_set(maclar, array[am], x) end where tek;
  if c.id is not null then   -- atışların sırası aynı kalır, yalnız ilk leg'e başlayan çevrilir: bütün puanlar öbür kişiye geçer
    update public.ortak_istanbul_canli set baslayan = 3 - baslayan, ok = null, duz = null, surum = surum + 1 where id = c.id;
    update public.ortak_istanbul_yarim set f = v, v = f where b = c.baslangic;
    if c.durum = 'kaydedildi' then perform public.ortak_istanbul_kayit_cevir(c.baslangic); end if;
  end if;
  return y;
end $$;

-- ============================ 5. ÇALIŞAN İŞLEVLERE EKLENEN SATIRLAR ============================
-- Aranan satır birebir ve bir kez bulunamazsa durur, hiçbir şey değişmez
do $$
declare d text; f text; x text[]; yeni text[] := array[
  ['oto_is', $e$select * into o from public.ortak_istanbul_oto q where q.tek for update;$e$, $y$if t = 'oto-degistir' then return public.ortak_istanbul_oto_degistir(p_o); end if;
  if t = 'oto-ac' then perform pg_advisory_xact_lock(hashtext('ortak_istanbul_canli')); end if;   -- kilit sırası hep aynı
  select * into o from public.ortak_istanbul_oto q where q.tek for update;$y$],
  ['oto_is', $e$case when o.kare is null then null else public.ortak_istanbul_oto_yer(o.kim, o.kare->'kisi') end,$e$, $y$public.ortak_istanbul_oto_yeri(o),$y$],
  ['oto_is', $e$jsonb_build_object('a', x->'a', 'b', x->'b') ||$e$, $y$jsonb_build_object('a', x->'a', 'b', x->'b', 'ba', c.baslayan) ||$y$],
  ['oto_is', $e$|| case when o.kare is not null and p_o->'no' is distinct from to_jsonb(o.no)$e$, $y$|| case when o.acik and o.soru is not null and an_ - o.soru_an < 90000 and public.ortak_istanbul_oto_soru_yeri(o.bekle->'kare') is not null then jsonb_build_object('soruYer', public.ortak_istanbul_oto_soru_yeri(o.bekle->'kare')) else '{}'::jsonb end
      || case when o.kare is not null and p_o->'no' is distinct from to_jsonb(o.no)$y$],
  ['oto_is', $e$soru = null, okuyan = null, sahip = 0, sebep = null where tek;$e$, $y$soru = null, bekle = null, okuyan = null, sahip = 0, sebep = null where tek;$y$],
  ['oto_is', $e$else degil || to_jsonb(n) end, soru = null where tek;$e$, $y$else degil || to_jsonb(n) end, soru = null, bekle = null where tek;$y$],
  ['oto_is', $e$degil = degil - n, soru = null where tek; return y;$e$, $y$degil = degil - n - ((x->>1) || '|' || (x->>0)), soru = null, bekle = null where tek;
    if o.acik and o.bekle is not null and x ? (o.bekle->'kare'->'kisi'->0->>'k') and x ? (o.bekle->'kare'->'kisi'->1->>'k') then   -- soru dururken atılan oklar da işlenir
      update public.ortak_istanbul_oto set sahip = (o.bekle->>'id')::bigint, an = an_, no = o.no + case when o.kare is distinct from o.bekle->'kare' then 1 else 0 end, deg = case when o.kare is distinct from o.bekle->'kare' then an_ else o.deg end, kare = o.bekle->'kare' where tek;
    end if; return y;$y$],
  ['oto_is', $e$set kim = '{}', degil = '[]', kare = null, no = o.no + 1 where tek;$e$, $y$set kim = '{}', degil = '[]', kare = null, no = o.no + 1, soru = null, bekle = null, maclar = (select coalesce(jsonb_object_agg(q.k, q.v - 'ters'), '{}'::jsonb) from jsonb_each(o.maclar) q(k, v)) where tek;$y$],
  ['oto_is', $e$else coalesce(public.ortak_istanbul_oto_yer(o.kim, dn.kare->'kisi'), jsonb_build_array(al, 3 - al)) end)$e$, $y$else public.ortak_istanbul_oto_deneme_yer(o.kim, dn.kare->'kisi') end)
      || case when not dn.kare ? 'bot' and public.ortak_istanbul_oto_yer(o.kim, dn.kare->'kisi') is not null then '{"bizim":true}'::jsonb else '{}'::jsonb end$y$],
  ['canli_cevap', $e$'{"v":9}'::jsonb$e$, $y$'{"v":10}'::jsonb$y$],
  -- kamera: Autodarts okunurken sıra onun gösterdiği oyuncudadır
  ['kam_mac', $e$yer jsonb; n int := 0;$e$, $y$yer jsonb; s jsonb; n int := 0;$y$],
  ['kam_mac', $e$select * into o from public.ortak_istanbul_oto x where x.tek;$e$, $y$s := h->'sira'; select * into o from public.ortak_istanbul_oto x where x.tek;$y$],
  ['kam_mac', $e$yer := public.ortak_istanbul_oto_yer(o.kim, o.kare->'kisi');$e$, $y$yer := public.ortak_istanbul_oto_yeri(o); if yer is not null and c.kip = 'ekran' and c.okuma and (o.maclar->(o.kare->>'am')->>'mac')::bigint = c.id then s := yer->((o.kare->'c'->>'p')::int); end if;$y$],
  ['kam_mac', $e$if yer->((o.kare->'c'->>'p')::int) = h->'sira' then$e$, $y$if yer->((o.kare->'c'->>'p')::int) = s then$y$],
  ['kam_mac', $e$jsonb_build_object('b', c.baslangic, 'sira', h->'sira', 'ok', n)$e$, $y$jsonb_build_object('b', c.baslangic, 'sira', s, 'ok', n)$y$]];
begin
  foreach f in array array['oto_is','canli_cevap','kam_mac'] loop
    select replace(pg_get_functiondef(p.oid), 'FUNCTION public.ortak_istanbul_' || f || '_9(', 'FUNCTION public.ortak_istanbul_' || f || '(') into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ortak_istanbul_' || f || '_9';
    foreach x slice 1 in array yeni loop
      if x[1] <> f then continue; end if;
      if (length(d) - length(replace(d, x[2], ''))) <> length(x[2]) then raise exception 'Beklenen satır bulunamadı: %. Hiçbir şey değişmedi.', f; end if; d := replace(d, x[2], x[3]);
    end loop;
    execute d;
  end loop;
end $$;

-- ============================ 6. İŞLEV İZİNLERİ ============================
-- Eklentinin kapısı (oto_yaz) dışında hiçbiri doğrudan çağrılamaz; değişen işlevlerin eski izinleri olduğu gibi durur
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as ad from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname <> 'ortak_istanbul_oto_yaz' and (p.proname like 'ortak\_istanbul\_%\_9' or p.proname like 'ortak\_istanbul\_oto\_%' or p.proname in ('ortak_istanbul_kayit_cevir','ortak_istanbul_canli_cevap','ortak_istanbul_kam_mac')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.ad);
  end loop;
end $$;
grant execute on function public.ortak_istanbul_oto_yaz(text, jsonb, boolean) to anon, authenticated;

-- "Oyuncuları değiştir" gerçek dart tablosunda da çalışıyor mu: son kayıtlı set çevrilip HEMEN geri alınır, geriye hiçbir şey kalmaz
do $$
declare b bigint; hal text := 'kayıtlı set yok, denenmedi';
begin
  select public.ortak_istanbul_ms(d.baslangic) into b from public.ortak_dart_maclar d where d.silindi is not true and jsonb_typeof(to_jsonb(d)->'oyunlar') = 'array' order by d.baslangic desc limit 1;
  if b is not null then
    begin   -- dart tablosu yalnız oyuncu oturumuyla değişir, SQL Editor oturumsuzdur: Ferhat'ın oturumuyla denenir, o da geri alınır
      perform set_config('request.jwt.claim.sub', t.kullanici_id::text, true), set_config('request.jwt.claims', json_build_object('sub', t.kullanici_id, 'role', 'authenticated')::text, true) from public.ortak_taraflar t where lower(t.ad::text) = 'ferhat';
      perform public.ortak_istanbul_kayit_cevir(b); raise exception using errcode = 'P0010', message = 'geri al';
    exception when sqlstate 'P0010' then hal := 'çalışıyor'; when others then hal := 'kayıtlı sette çalışmıyor: ' || left(sqlerrm, 160); end;
  end if;
  perform set_config('ist.cevir', hal, false);
end $$;

commit;
-- Son iki günün maçları: deneme olanlar geçmişe, ödüle ya da para hesabına girmiş mi? YALNIZ OKUR
select 'tamam' as sonuc, null::text as basladi, null::text as skor, 'Oyuncuları değiştir: ' || coalesce(nullif(current_setting('ist.cevir', true), ''), 'denenmedi') as hal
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
