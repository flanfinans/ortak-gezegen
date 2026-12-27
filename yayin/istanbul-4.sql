-- İstanbul oyunu · dördüncü yayın: kapanmayan maç, sorulmayan bitiren ok, kalıcı sohbet, değişiklik kaydı, eşit yetki.
-- Yerelde sınandı: node inceleme/sql-dene.mjs
-- Önce yayin/istanbul.sql, istanbul-2.sql ve istanbul-3.sql çalışmış olmalı. İkinci kez çalıştırmak zarar vermez.
-- SÜREN SET VARKEN ÇALIŞMAZ (kendisi durur, hiçbir şey değişmez). Çalışmadan önce kayıtların kilitli bir kopyasını alır (ortak_yedek_4_...).
-- DİKKAT: istanbul.sql, -2 ya da -3 sonradan yeniden çalıştırılırsa bu dosya da ardından yine çalıştırılır.
-- Bu dosya çalışmadan yeni modül yayınlanırsa oyun eskisi gibi çalışır; kalıcı sohbet, düzeltme ve değişiklik listesi görünmez.
-- Geri alma: yayin/istanbul-4-geri-al.sql, ardından istanbul-2.sql ve istanbul-3.sql. Hiçbir kayıt silinmez.

begin;

do $$ begin
  if to_regclass('public.ortak_istanbul_planlar') is null then raise exception 'Önce yayin/istanbul-3.sql çalıştırılmalı.'; end if;
  if exists (select 1 from public.ortak_istanbul_canli c where c.durum in ('suruyor','bitti','kaydediliyor') and jsonb_array_length(c.e) > 0
              and (extract(epoch from clock_timestamp()) * 1000)::bigint - c.guncel < 21600000) then
    raise exception 'Süren bir set var. Set bitip kaydedilince yeniden çalıştır; şimdi hiçbir şey değişmedi.';
  end if;
end $$;

-- ============================ 1. YEDEK ============================
-- Bir kez alınır, sonraki çalıştırmalar üstüne yazmaz. Kimse okuyamaz; yalnız Supabase'in kendi ekranından görülür.
do $$
declare t text;
begin
  foreach t in array array['ortak_dart_maclar','ortak_dart_seriler','ortak_istanbul_hamleler','ortak_istanbul_canli','ortak_istanbul_davetler','ortak_istanbul_izleyiciler','ortak_istanbul_mesajlar'] loop
    if to_regclass('public.ortak_yedek_4_' || substr(t, 7)) is null then
      execute format('create table public.%I as table public.%I', 'ortak_yedek_4_' || substr(t, 7), t);
      execute format('alter table public.%I enable row level security', 'ortak_yedek_4_' || substr(t, 7));
      execute format('revoke all on public.%I from public, anon, authenticated', 'ortak_yedek_4_' || substr(t, 7));
    end if;
  end loop;
end $$;

-- ============================ 2. CANLI MAÇ ============================
-- ok: süren turun okları (yalnız gösterilir) · yak: bitiren oku kesin bilinmeyen leg'ler
alter table public.ortak_istanbul_canli add column if not exists ok jsonb;
alter table public.ortak_istanbul_canli add column if not exists yak jsonb not null default '[]';

-- Günü gelen ilk ileri tarihli maç: canlı maç cevabıyla gider, panelin ayrı işlemi gerekmez
create or replace function public.ortak_istanbul_siradaki_plan() returns jsonb language sql volatile set search_path = ''
as $$ select jsonb_build_object('id', p.id, 'saat', public.ortak_istanbul_ms(p.saat), 'final', p.final) from public.ortak_istanbul_planlar p where p.saat > clock_timestamp() - interval '6 hours' order by p.saat, p.id limit 1 $$;

-- istanbul-2.sql'dekinin aynısı; tek fark: atışı olan maç hiç kendiliğinden kapanmaz
create or replace function public.ortak_istanbul_canli_son() returns public.ortak_istanbul_canli
  language plpgsql security definer set search_path = ''
as $$
declare m public.ortak_istanbul_canli; an bigint := public.ortak_istanbul_simdi(); ilk int; bos public.ortak_istanbul_canli;
begin
  select * into m from public.ortak_istanbul_canli order by id desc limit 1 for update;
  if not found then return bos; end if;
  ilk := m.surum;
  if m.bek is not null and (m.bek->>'son')::bigint <= an then m.bek := null; m.surum := m.surum + 1; end if;
  if m.durum in ('suruyor','bitti','kaydediliyor') and jsonb_array_length(m.e) = 0 and an - m.guncel > 21600000 then m.durum := 'birakildi'; m.bek := null; m.kapanis := jsonb_build_object('ne', 'bayat', 'kim', null, 'an', m.guncel + 21600000); m.surum := m.surum + 1; end if;
  if m.durum in ('bitti','kaydediliyor') and exists (select 1 from public.ortak_dart_maclar d where public.ortak_istanbul_ms(d.baslangic) = m.baslangic) then
    m.durum := 'kaydedildi'; m.bek := null; m.kapanis := jsonb_build_object('ne', 'kaydedildi', 'kim', null, 'an', an); m.guncel := an; m.surum := m.surum + 1;
  end if;
  if m.surum <> ilk then update public.ortak_istanbul_canli set bek = m.bek, durum = m.durum, kapanis = m.kapanis, guncel = m.guncel, surum = m.surum where id = m.id; end if;
  if m.durum in ('suruyor','bitti','kaydediliyor') or an - m.guncel < 120000 then return m; end if;
  return bos;
end $$;

-- 's' HEP 2 KALIR (panellerin sunucusu tam 2 arar); yeni özellikler 'v' ile bildirilir
create or replace function public.ortak_istanbul_canli_cevap(m public.ortak_istanbul_canli) returns jsonb language sql volatile set search_path = ''
as $$ select jsonb_build_object('simdi', t.an, 's', 2, 'v', 4, 'plan', public.ortak_istanbul_siradaki_plan(), 'ben', lower(public.ortak_istanbul_ben()), 'panel', public.ortak_istanbul_paneller(), 'mac', case when m.id is null then null else
  jsonb_build_object('id', m.id, 'surum', m.surum, 'b', m.baslangic, 'z', m.son_bitis, 'ba', m.baslayan, 'u', m.deger, 'acan', m.acan, 'kip', m.kip, 'yazan', m.yazan,
                     'okuma', m.okuma, 'e', m.e, 'g', m.g, 'bek', m.bek, 'durum', m.durum, 'gorulme', m.gorulme, 'gordu', m.gordu, 'kapanis', m.kapanis, 'duz', m.duz, 'm', m.m, 'ok', m.ok, 'yak', m.yak) end,
  'kapanan', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'b', x.baslangic, 'acan', x.acan, 'skor', jsonb_build_array((x.h->>'s1')::int, (x.h->>'s2')::int), 'kapanis', x.kapanis) order by x.id desc), '[]'::jsonb)
                from (select c.id, c.baslangic, c.acan, c.kapanis, public.ortak_istanbul_canli_hesap(c.baslayan, c.e) as h from public.ortak_istanbul_canli c
                       where c.kapanis is not null and t.an - (c.kapanis->>'an')::bigint < 86400000 order by c.id desc limit 5) x))
  from (select public.ortak_istanbul_simdi() as an) t $$;

-- ============================ 3. KALICI SOHBET ============================
-- ortak_istanbul_mesajlar hız sınırı içindir ve bir saatte silinir; maçın sohbeti burada kalır. no: mesajın sırası · b: maçın başlangıcı (ms) · l: o andaki leg skoru
create table if not exists public.ortak_istanbul_sohbet (
  no       bigint  primary key,
  b        bigint  not null,
  davet_id bigint  not null,
  kimden   bigint  not null,
  ad       text    not null,
  taraf    text    not null check (taraf in ('ferhat','volkan')),
  metin    text    not null check (char_length(metin) between 1 and 60),
  an       bigint  not null,
  l        jsonb,
  silen    text    check (silen in ('ferhat','volkan')),
  silindi  bigint
);
create index if not exists ortak_istanbul_sohbet_b on public.ortak_istanbul_sohbet (b, no);
create index if not exists ortak_istanbul_sohbet_davet on public.ortak_istanbul_sohbet (davet_id, no);
alter table public.ortak_istanbul_sohbet enable row level security;
revoke all on public.ortak_istanbul_sohbet from public, anon, authenticated;

create or replace function public.ortak_istanbul_sohbete_yaz() returns trigger
  language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.ortak_istanbul_sohbet (no, b, davet_id, kimden, ad, taraf, metin, an, l)
    select new.id, d.mac_baslangic, d.id, i.id, i.ad, i.taraf, new.metin, public.ortak_istanbul_ms(new.an), case when h.h is not null then jsonb_build_array(h.h->'s1', h.h->'s2') end
      from public.ortak_istanbul_davetler d join public.ortak_istanbul_izleyiciler i on i.id = new.kimden
      cross join lateral (select case when d.yayin is not null then public.ortak_istanbul_canli_hesap((d.yayin->>'ba')::int, d.yayin->'e') end as h) h
     where d.id = new.davet_id and d.mac_baslangic is not null
    on conflict (no) do nothing;
  return new;
end $$;
drop trigger if exists ortak_istanbul_sohbete_yaz on public.ortak_istanbul_mesajlar;
create trigger ortak_istanbul_sohbete_yaz after insert on public.ortak_istanbul_mesajlar for each row execute function public.ortak_istanbul_sohbete_yaz();

-- Daha silinmemiş eski mesajlar ait oldukları maça yerleşir. O andaki leg skoru bilinmez, boş kalır
insert into public.ortak_istanbul_sohbet (no, b, davet_id, kimden, ad, taraf, metin, an)
  select m.id, d.mac_baslangic, d.id, i.id, i.ad, i.taraf, m.metin, public.ortak_istanbul_ms(m.an)
    from public.ortak_istanbul_mesajlar m join public.ortak_istanbul_davetler d on d.id = m.davet_id join public.ortak_istanbul_izleyiciler i on i.id = m.kimden where d.mac_baslangic is not null
  on conflict (no) do nothing;

-- Maçın son 20 mesajı (eskiden yalnız son 15 saniye). Susturulan kişinin ve silinen mesajlar gitmez. p_oyuncu: yazanın numarası da gider
create or replace function public.ortak_istanbul_mesaj_eki(p bigint, p_oyuncu boolean) returns jsonb
  language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('kapali', d.mesaj_kapali, 'l', case when d.mesaj_kapali then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object('no', q.no, 'ad', q.ad, 't', q.taraf, 'y', q.metin, 'yas', q.yas) || case when p_oyuncu then jsonb_build_object('n', q.kimden) else '{}'::jsonb end order by q.no)
    from (select s.no, s.metin, s.kimden, i.ad, i.taraf, least(2000000000, greatest(0, floor(extract(epoch from clock_timestamp()) * 1000) - s.an))::int as yas from public.ortak_istanbul_sohbet s join public.ortak_istanbul_izleyiciler i on i.id = s.kimden
           where s.davet_id = p and s.b is not distinct from d.mac_baslangic and s.silindi is null and not i.sus order by s.no desc limit 20) q), '[]'::jsonb) end) from public.ortak_istanbul_davetler d where d.id = p $$;

-- ============================ 4. DEĞİŞİKLİK KAYDI ============================
-- Bitmiş maçta ve para kaydında kim neyi değiştirdi. Kimse yazamaz ve silemez; iki oyuncu okur
create table if not exists public.ortak_istanbul_degisiklikler (
  id   bigint generated always as identity primary key,
  an   bigint not null,
  kim  text   check (kim in ('ferhat','volkan')),              -- boş: panel dışından
  tur  text   not null check (tur in ('mac-sil','mac-geri','mac-skor','mac-ekle','seri-odendi','seri-deger','ok-duzelt','mesaj-sil','eski-ekle','eski-sil','eski-odendi')),
  b    bigint,                                                 -- maçın başlangıcı (ms)
  eski jsonb,
  yeni jsonb
);
alter table public.ortak_istanbul_degisiklikler enable row level security;
revoke all on public.ortak_istanbul_degisiklikler from public, anon, authenticated;
create or replace function public.ortak_istanbul_kaydet_degisiklik(p_tur text, p_b bigint, p_eski jsonb, p_yeni jsonb) returns void language sql volatile set search_path = ''
as $$ insert into public.ortak_istanbul_degisiklikler (an, kim, tur, b, eski, yeni) values ((extract(epoch from clock_timestamp()) * 1000)::bigint, lower(public.ortak_istanbul_ben()), p_tur, p_b, p_eski, p_yeni) $$;

-- Burada bir aksilik olursa asıl kayıt yine yapılır
create or replace function public.ortak_istanbul_dart_izle() returns trigger
  language plpgsql security definer set search_path = ''
as $$
declare e jsonb := to_jsonb(old); y jsonb := to_jsonb(new); a text[]; f jsonb; g jsonb;
begin
  if tg_table_name = 'ortak_dart_maclar' then
    if (e->>'silindi')::boolean is distinct from (y->>'silindi')::boolean then
      perform public.ortak_istanbul_kaydet_degisiklik(case when (y->>'silindi')::boolean then 'mac-sil' else 'mac-geri' end, public.ortak_istanbul_ms(new.baslangic), jsonb_build_object('skor', jsonb_build_array(e->'skor1', e->'skor2')), null);
    end if;
    a := array['skor1','skor2','oyunlar','oyun_ucreti','oyuncu1','oyuncu2','baslangic','bitis','seri_id'];
  else a := array['odendi','mac_degeri']; end if;
  select jsonb_object_agg(k, e->k), jsonb_object_agg(k, y->k) into f, g from unnest(a) k where e->k is distinct from y->k;
  if f is not null and tg_table_name = 'ortak_dart_maclar' then perform public.ortak_istanbul_kaydet_degisiklik('mac-skor', public.ortak_istanbul_ms(new.baslangic), f, g);
  elsif f is not null then perform public.ortak_istanbul_kaydet_degisiklik(case when f ? 'odendi' then 'seri-odendi' else 'seri-deger' end, null, f || jsonb_build_object('no', y->'no'), g || jsonb_build_object('no', y->'no')); end if;
  return new;
exception when others then raise warning 'Değişiklik kaydı yazılamadı: %', sqlerrm; return new;
end $$;
drop trigger if exists zz_ortak_istanbul_dart_izle on public.ortak_dart_maclar;
create trigger zz_ortak_istanbul_dart_izle after update on public.ortak_dart_maclar for each row execute function public.ortak_istanbul_dart_izle();
drop trigger if exists zz_ortak_istanbul_dart_izle on public.ortak_dart_seriler;
create trigger zz_ortak_istanbul_dart_izle after update on public.ortak_dart_seriler for each row execute function public.ortak_istanbul_dart_izle();

create or replace function public.ortak_istanbul_hamle_izle() returns trigger
  language plpgsql security definer set search_path = ''
as $$
begin
  if new.tur = 'eski-sonuc' then perform public.ortak_istanbul_kaydet_degisiklik('eski-ekle', null, null, new.veri);
  elsif new.tur = 'eski-sonuc-sil' then perform public.ortak_istanbul_kaydet_degisiklik('eski-sil', null, (select h.veri from public.ortak_istanbul_hamleler h where h.id::text = new.hedef), null);
  elsif new.tur = 'eski-odendi' then perform public.ortak_istanbul_kaydet_degisiklik('eski-odendi', null, null, new.veri || coalesce((select jsonb_build_object('n', h.veri->'n') from public.ortak_istanbul_hamleler h where h.id::text = new.hedef), '{}'::jsonb)); end if;
  return new;
exception when others then raise warning 'Değişiklik kaydı yazılamadı: %', sqlerrm; return new;
end $$;
drop trigger if exists zz_ortak_istanbul_hamle_izle on public.ortak_istanbul_hamleler;
create trigger zz_ortak_istanbul_hamle_izle after insert on public.ortak_istanbul_hamleler for each row execute function public.ortak_istanbul_hamle_izle();

-- ============================ 5. MAÇA BAĞLI OLMAYAN İŞLER ============================
-- 'canli-yaz' yolundan gelir (panele yeni işlem gerekmez). Karşılığı src/ortak/istanbul/ek.ts
create or replace function public.ortak_istanbul_ek_is(p_o jsonb) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
declare ben text := lower(public.ortak_istanbul_ben()); t text := p_o->>'t'; y jsonb := jsonb_build_object('simdi', public.ortak_istanbul_simdi(), 'ek', true, 'ok', true);
        b_ bigint; n_ bigint; o_ int; ok_ int; h record; s record; l jsonb; son int; eski int; n int := 0; neden text;
begin
  if ben is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  if octet_length(p_o::text) > 300 then return y || '{"ok":false,"neden":"gecersiz"}'; end if;
  if jsonb_typeof(p_o->'b') = 'number' and p_o->>'b' ~ '^\d{1,15}$' then b_ := (p_o->>'b')::bigint; end if;
  if t = 'sohbet' then
    if b_ is null then return y || '{"ok":false,"neden":"gecersiz"}'; end if;
    n_ := case when jsonb_typeof(p_o->'son') = 'number' and p_o->>'son' ~ '^\d{1,15}$' then (p_o->>'son')::bigint else 0 end;
    return y || jsonb_build_object(
      'l', (select coalesce(jsonb_agg(jsonb_build_object('no', q.no, 'ad', q.ad, 't', q.taraf, 'y', q.metin, 'an', q.an, 'l', q.l) order by q.no), '[]'::jsonb) from (select * from public.ortak_istanbul_sohbet c where c.b = b_ and c.no > n_ and c.silindi is null order by c.no desc limit 400) q),
      'sil', (select coalesce(jsonb_agg(q.no order by q.no), '[]'::jsonb) from (select c.no from public.ortak_istanbul_sohbet c where c.b = b_ and c.silindi is not null order by c.no desc limit 100) q));
  elsif t = 'sohbet-maclar' then
    return y || jsonb_build_object('maclar', (select coalesce(jsonb_agg(jsonb_build_object('b', q.b, 'n', q.n) order by q.b desc), '[]'::jsonb) from (select c.b, count(*)::int as n from public.ortak_istanbul_sohbet c where c.silindi is null group by c.b order by c.b desc limit 500) q));
  elsif t = 'sohbet-sil' then
    update public.ortak_istanbul_sohbet c set silen = ben, silindi = (extract(epoch from clock_timestamp()) * 1000)::bigint
      where c.silindi is null and c.no = case when jsonb_typeof(p_o->'no') = 'number' and p_o->>'no' ~ '^\d{1,15}$' then (p_o->>'no')::bigint end returning * into s;
    if not found then return y || '{"ok":false,"neden":"yok"}'; end if;
    delete from public.ortak_istanbul_mesajlar where id = s.no;
    perform public.ortak_istanbul_kaydet_degisiklik('mesaj-sil', s.b, jsonb_build_object('ad', s.ad, 'y', s.metin), null);
    return y;
  elsif t = 'degisiklikler' then
    return y || jsonb_build_object('degisiklikler', (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'an', q.an, 'kim', q.kim, 'tur', q.tur, 'b', q.b, 'eski', q.eski, 'yeni', q.yeni) order by q.id desc), '[]'::jsonb) from (select * from public.ortak_istanbul_degisiklikler c order by c.id desc limit 60) q));
  elsif t = 'ok-duzelt' then                                     -- yalnız bitiren ok; kazanan, set skoru ve para değişmez
    if jsonb_typeof(p_o->'o') = 'number' and p_o->>'o' ~ '^[0-8]$' then o_ := (p_o->>'o')::int; end if;
    if jsonb_typeof(p_o->'ok') = 'number' and p_o->>'ok' ~ '^[1-3]$' then ok_ := (p_o->>'ok')::int; end if;
    if b_ is null or o_ is null or ok_ is null then return y || '{"ok":false,"neden":"gecersiz"}'; end if;
    if not exists (select 1 from public.ortak_dart_maclar x where public.ortak_istanbul_ms(x.baslangic) = b_ and x.silindi is not true) then return y || '{"ok":false,"neden":"yok"}'; end if;
    neden := 'yok';
    for h in select * from public.ortak_istanbul_hamleler x where x.tur = 'dokum' and public.ortak_istanbul_ms(x.baslangic) = b_ order by x.id for update loop
      l := h.veri->'l'->o_; continue when l is null or jsonb_typeof(l) <> 'array' or jsonb_array_length(l) < 3;
      son := (l->>-1)::int;
      if ok_ < public.ortak_istanbul_en_az_ok(son) then neden := 'ok'; continue; end if;
      if ok_ < 3 and exists (select 1 from jsonb_array_elements(coalesce(h.veri->'x', '[]'::jsonb)) q(v) where (q.v->>0)::int = o_ and (q.v->>1)::int = jsonb_array_length(l) - 3) then neden := 'ozel'; continue; end if;
      eski := (l->>1)::int; if eski = ok_ and not coalesce(h.veri->'y' @> to_jsonb(o_), false) then return y; end if;   -- zaten böyle
      h.veri := jsonb_set(h.veri, array['l', o_::text, '1'], to_jsonb(ok_));
      if h.veri ? 'y' then
        l := (select coalesce(jsonb_agg(q.v order by q.no), '[]'::jsonb) from jsonb_array_elements(h.veri->'y') with ordinality q(v, no) where q.v <> to_jsonb(o_));
        h.veri := case when jsonb_array_length(l) > 0 then jsonb_set(h.veri, '{y}', l) else h.veri - 'y' end;
      end if;
      update public.ortak_istanbul_hamleler x set veri = h.veri where x.id = h.id; n := n + 1;
    end loop;
    if n = 0 then return y || jsonb_build_object('ok', false, 'neden', neden); end if;
    perform public.ortak_istanbul_kaydet_degisiklik('ok-duzelt', b_, jsonb_build_object('o', o_, 'ok', eski), jsonb_build_object('o', o_, 'ok', ok_));
    return y;
  end if;
  return y || '{"ok":false,"neden":"gecersiz"}';
end $$;

-- istanbul-2.sql'dekinin aynısı; farkları: bitiren ok sorulmaz (ok 0: bilinmiyor), süren turun okları, maça bağlı olmayan işler
create or replace function public.ortak_istanbul_canli_yaz(p_mac bigint, p_n int, p_k text, p_o jsonb) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
declare ben text := lower(public.ortak_istanbul_ben()); rakip text; m public.ortak_istanbul_canli; an bigint; c text; t text := p_o->>'t';
        d jsonb; sira int; bo int; be int; kz int; oyun int; tur int; l1 int; l2 int; no int; son_tur int; ben_son int; kim_yazar text; hepsi boolean;
        neden text; izin boolean; yeni jsonb; y jsonb; p int; i int; en int; kim text; x text; tk jsonb; r int; bit int; yk jsonb;
begin
  if ben is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  if t in ('sohbet','sohbet-sil','sohbet-maclar','ok-duzelt','degisiklikler') then return public.ortak_istanbul_ek_is(p_o); end if;   -- süren maça bağlı değil
  perform pg_advisory_xact_lock(hashtext('ortak_istanbul_canli')); m := public.ortak_istanbul_canli_son(); an := public.ortak_istanbul_simdi();
  if m.id is null or m.id is distinct from p_mac then return public.ortak_istanbul_canli_cevap(m) || '{"ok":false,"neden":"mac-yok"}'; end if;
  if p_k is null or p_k !~ '^[a-z0-9]{4,12}\.[0-9]{1,9}$' or jsonb_typeof(p_o) is distinct from 'object' or octet_length(p_o::text) > 2000 then
    return public.ortak_istanbul_canli_cevap(m) || '{"ok":false,"neden":"gecersiz"}';
  end if;
  c := split_part(p_k, '.', 1);
  if m.k ? p_k then return public.ortak_istanbul_canli_cevap(m) || '{"ok":true}' || case when m.izin_c = c and m.durum = 'kaydediliyor' then '{"izin":true}'::jsonb else '{}'::jsonb end; end if;
  rakip := case ben when 'ferhat' then 'volkan' else 'ferhat' end; no := case ben when 'ferhat' then 1 else 2 end;
  if t is distinct from 'gordu' and t is distinct from 'olmaz' then   -- daveti görmek ya da geri çevirmek maça katılmak değildir
    m.gorulme := m.gorulme || jsonb_build_object(ben, an); update public.ortak_istanbul_canli set gorulme = m.gorulme where id = m.id;
  end if;
  d := public.ortak_istanbul_canli_hesap(m.baslayan, m.e); sira := (d->>'sira')::int; bo := (d->>'bo')::int; be := (d->>'be')::int; kz := (d->>'kz')::int; oyun := (d->>'oyun')::int; tur := (d->>'tur')::int;
  l1 := (d->>'l1')::int; l2 := (d->>'l2')::int; son_tur := greatest(l1, l2); ben_son := case no when 1 then l1 else l2 end;
  -- iki tarafı da yazan biri var mı: tek ekran kipi ya da çalışan ekrandan okuma
  kim_yazar := case when m.kip = 'tek' or (m.kip = 'ekran' and m.okuma and m.yazan is not null and an - (m.gorulme->>m.yazan)::bigint < 10000) then m.yazan end;
  hepsi := kim_yazar is not null and kim_yazar = ben;
  p := case when jsonb_typeof(p_o->'p') = 'number' and p_o->>'p' ~ '^\d{1,3}$' then (p_o->>'p')::int end;
  i := case when jsonb_typeof(p_o->'i') = 'number' and p_o->>'i' ~ '^\d{1,4}$' then (p_o->>'i')::int end;
  bit := case when t in ('atis','duzelt','duzelt-geri','bitti') and jsonb_typeof(p_o->'ok') = 'number' and p_o->>'ok' ~ '^[0-3]$' then (p_o->>'ok')::int end;   -- bitiren ok; 0: bilinmiyor, sorulmaz
  yk := case when jsonb_array_length(m.yak) > 0 then jsonb_build_object('yak', m.yak) else '{}'::jsonb end;

  if m.durum in ('suruyor','bitti','kaydediliyor') and m.bek is not null and m.bek->>'tur' <> 'birak' then m.bek := null; end if;   -- eski sürümün sorusu
  if m.durum not in ('suruyor','bitti','kaydediliyor') then neden := 'kapali';
  elsif t in ('atis','bitti','geri','duzelt','ozel','sira','son-diger','duzelt-geri','oklar') and m.durum = 'kaydediliyor' then neden := 'kapali';
  elsif t in ('atis','bitti','geri','duzelt','ozel','sira','son-diger','duzelt-geri','oklar') and p_n is distinct from jsonb_array_length(m.e) then neden := 'geride';
  elsif t in ('bas-oy','teklif','teklif-sil','itiraz') and jsonb_array_length(m.e) > 0 then neden := 'geride';   -- ilk atışla kilitlenir
  elsif t = 'atis' then
    if kz > 0 or bo > 0 then neden := 'geride';
    elsif coalesce(kim_yazar, case sira when 1 then 'ferhat' else 'volkan' end) <> ben then neden := 'sira-degil';
    elsif not public.ortak_istanbul_tur_puani(p) then neden := 'puan';
    elsif jsonb_array_length(m.e) >= 900 then neden := 'gecersiz';
    else
      yeni := m.e || to_jsonb(p); if m.duz ? 'ne' or m.duz->>'kim' <> (case sira when 1 then 'ferhat' else 'volkan' end) then m.duz := null; end if;
      x := case when p_o->>'x' in ('d','t') then p_o->>'x' end; y := public.ortak_istanbul_canli_hesap(m.baslayan, yeni);
      if (y->>'be')::int = 3 or ((y->>'bo')::int > 0 and public.ortak_istanbul_ozel_olur(p, x)) then yeni := yeni || to_jsonb(-3); m.son_bitis := an;
      elsif (y->>'bo')::int > 0 and bit is not null then
        if bit < (y->>'be')::int then m.yak := m.yak || (y->'oyun'); bit := 3; end if; yeni := yeni || to_jsonb(-bit); m.son_bitis := an;
      end if;
      if x is not null and public.ortak_istanbul_canli_hesap(m.baslayan, yeni || jsonb_build_array(jsonb_build_object('t', 'x', 'x', x))) is not null then yeni := yeni || jsonb_build_array(jsonb_build_object('t', 'x', 'x', x)); end if;
    end if;
  elsif t = 'bitti' then
    en := bit;
    if bo = 0 then neden := 'geride';
    elsif coalesce(kim_yazar, case bo when 1 then 'ferhat' else 'volkan' end) <> ben then neden := 'sira-degil';
    elsif en is null or (en > 0 and en < be) then neden := 'ok';
    else if en = 0 then en := 3; m.yak := m.yak || to_jsonb(oyun); end if; m.son_bitis := an; yeni := m.e || to_jsonb(-en); end if;
  elsif t = 'geri' then
    if m.duz->>'ne' = 'son' and (m.duz->>'n')::int = jsonb_array_length(m.e) then yeni := m.duz->'once'; m.duz := null; -- son puanın devri geri alınır, puan silinmez
    elsif m.e->-1->>'t' = 'sira' then yeni := m.e - (jsonb_array_length(m.e) - 1); m.duz := null;
    elsif son_tur < 0 then neden := 'gecersiz'; elsif not hepsi and son_tur <> ben_son then neden := 'yetki';
    else yeni := public.ortak_istanbul_dilim(m.e, son_tur); m.duz := null; end if;
  elsif t = 'duzelt' then
    if i is null or i > jsonb_array_length(m.e) - 1 or not (case when hepsi then i in (l1, l2) else i = ben_son end) then neden := 'yetki';
    elsif not public.ortak_istanbul_tur_puani(p) then neden := 'puan';
    else
      yeni := public.ortak_istanbul_canli_duzelt(m.baslayan, m.e, i, p);
      if yeni is null then neden := 'gecersiz';
      elsif i <> son_tur and (m.e->>i)::int <> p then                                                  -- rakip sonradan attı: hemen işler, ona bildirilir
        m.duz := jsonb_build_object('kim', case when i = l1 then 'ferhat' else 'volkan' end, 'i', i, 'eski', m.e->i, 'yeni', p, 'once', m.e, 'n', -1) || yk;
      else m.duz := null; end if;
    end if;
  elsif t = 'ozel' then
    x := p_o->>'x'; y := m.e || jsonb_build_array(jsonb_build_object('t', 'x', 'x', x));
    if son_tur < 0 then neden := 'gecersiz'; elsif not hepsi and son_tur <> ben_son then neden := 'yetki';
    elsif x is null or x not in ('d','t') or public.ortak_istanbul_canli_hesap(m.baslayan, y) is null then neden := 'gecersiz'; else yeni := y; end if;
  elsif t = 'sira' then                                          -- istenen kişi yazılır: iki kişi aynı anda basarsa iki kez dönmez
    en := case when jsonb_typeof(p_o->'kim') = 'number' and p_o->>'kim' ~ '^[12]$' then (p_o->>'kim')::int end;
    if en is null then neden := 'gecersiz'; elsif kz > 0 or bo > 0 then neden := 'geride'; elsif sira = en then null; elsif jsonb_array_length(m.e) >= 900 then neden := 'gecersiz';
    else
      m.ok := null; m.duz := jsonb_build_object('kim', ben, 'i', -1, 'eski', 3 - en, 'yeni', en, 'once', m.e, 'n', 0, 'ne', 'sira');
      if jsonb_array_length(m.e) = 0 then m.duz := m.duz || jsonb_build_object('ba', m.baslayan); m.baslayan := en;
      else yeni := public.ortak_istanbul_cevir(m.e); m.duz := m.duz || '{"n":-1}'; end if;
    end if;
  elsif t = 'son-diger' then
    yeni := public.ortak_istanbul_son_diger(m.baslayan, m.e);
    if yeni is null or jsonb_array_length(yeni) > 900 then neden := 'gecersiz';
    else m.duz := jsonb_build_object('kim', ben, 'i', -1, 'eski', case when l1 > l2 then 1 else 2 end, 'yeni', case when l1 > l2 then 2 else 1 end, 'once', m.e, 'n', -1, 'ne', 'son'); end if;
  elsif t in ('bas-oy','teklif','teklif-sil','itiraz') then      -- maç başı: kuralları bilmez, yalnız biçim ve kimin adına olduğu
    kim := case when hepsi and p_o->>'kim' in ('ferhat','volkan') then p_o->>'kim' else ben end;
    i := case when jsonb_typeof(p_o->'i') = 'number' and p_o->>'i' ~ '^(-1|\d)$' then (p_o->>'i')::int end; tk := case when i >= 0 then m.m->'t'->i end;
    if t = 'bas-oy' then
      if p_o->'y' = '0'::jsonb or (jsonb_typeof(p_o->'y') = 'string' and p_o->>'y' ~ '^[a-z0-9-]{1,60}$') then m.m := jsonb_set(m.m, array['oy', kim], p_o->'y'); else neden := 'gecersiz'; end if;
    elsif t = 'teklif' then
      if jsonb_typeof(p_o->'o') is distinct from 'number' or p_o->>'o' !~ '^[0-4]$' or jsonb_typeof(p_o->'a') is distinct from 'string' or p_o->>'a' !~ '^[a-z0-9-]{1,60}$'
         or not coalesce(jsonb_typeof(p_o->'b') = 'null' or (jsonb_typeof(p_o->'b') = 'string' and p_o->>'b' ~ '^[a-z0-9-]{1,60}$'), false)
         or (select count(*) from jsonb_array_elements(m.m->'t') q(v) where q.v->>'k' = kim) >= 2
         or exists (select 1 from jsonb_array_elements(m.m->'t') q(v) where q.v->'o' = p_o->'o' and not q.v ? 'r') then neden := 'gecersiz';
      else m.m := jsonb_set(m.m, '{t}', (m.m->'t') || jsonb_build_array(jsonb_build_object('k', kim, 'o', p_o->'o', 'a', p_o->'a', 'b', p_o->'b'))); end if;
    elsif t = 'teklif-sil' then
      if tk is null then neden := 'gecersiz'; elsif tk->>'k' <> kim then neden := 'yetki'; elsif tk ? 'r' then neden := 'gecersiz'; else m.m := m.m #- array['t', i::text]; end if;
    else
      r := case when jsonb_typeof(p_o->'r') = 'number' and p_o->>'r' ~ '^[0-2]$' then (p_o->>'r')::int end;
      if r is null then neden := 'gecersiz'; elsif i = -1 then m.m := case when r > 0 then m.m || jsonb_build_object('i', kim) else m.m - 'i' end;
      elsif tk is null then neden := 'gecersiz'; elsif tk->>'k' = kim then neden := 'yetki';
      elsif r = 0 and exists (select 1 from jsonb_array_elements(m.m->'t') with ordinality q(v, no) where q.no <> i + 1 and q.v->'o' = tk->'o' and not q.v ? 'r') then neden := 'gecersiz';
      else m.m := jsonb_set(m.m, array['t', i::text], case when r > 0 then tk || jsonb_build_object('r', r) else tk - 'r' end); end if;
    end if;
  elsif t = 'duzelt-geri' then
    if m.duz is null then neden := 'geride'; elsif m.duz->>'kim' = ben and not hepsi then neden := 'yetki';
    elsif m.duz ? 'ne' then
      if jsonb_array_length(m.e) <> (m.duz->>'n')::int then neden := 'geride'; else yeni := m.duz->'once'; if m.duz ? 'ba' then m.baslayan := (m.duz->>'ba')::int; end if; m.duz := null; end if;
    else
      yeni := case when jsonb_array_length(m.e) = (m.duz->>'n')::int then m.duz->'once' else public.ortak_istanbul_canli_duzelt(m.baslayan, m.e, (m.duz->>'i')::int, (m.duz->>'eski')::int) end;
      if yeni is null then neden := 'gecersiz'; else if m.duz ? 'yak' and jsonb_array_length(m.e) = (m.duz->>'n')::int then m.yak := m.duz->'yak'; end if; m.duz := null; end if;
    end if;
  elsif t = 'oklar' then                                         -- süren turun okları: yalnız gösterilir, puan sayılmaz
    if kz > 0 or bo > 0 then neden := 'geride';
    elsif p_o->'kim' is distinct from to_jsonb(sira) or coalesce(kim_yazar, case sira when 1 then 'ferhat' else 'volkan' end) <> ben then neden := 'sira-degil';
    elsif jsonb_typeof(p_o->'l') is distinct from 'array' or p is null or p > 180 then neden := 'gecersiz';
    elsif jsonb_array_length(p_o->'l') > 3 or exists (select 1 from jsonb_array_elements(p_o->'l') q(v) where jsonb_typeof(q.v) <> 'null' and (jsonb_typeof(q.v) <> 'string' or q.v #>> '{}' !~ '^(0|25|BULL|[DT]?([1-9]|1[0-9]|20))$')) then neden := 'gecersiz';
    else m.ok := case when jsonb_array_length(p_o->'l') > 0 then jsonb_build_object('n', jsonb_array_length(m.e), 'kim', sira, 'l', p_o->'l', 'p', p) end; end if;
  elsif t = 'oy' then
    if m.bek is null or jsonb_typeof(p_o->'kabul') is distinct from 'boolean' then neden := 'gecersiz';
    elsif not (p_o->>'kabul')::boolean then m.bek := null;
    elsif m.bek->>'kim' = ben then neden := 'yetki';
    else m.durum := 'birakildi'; m.kapanis := jsonb_build_object('ne', 'birakildi', 'kim', m.bek->>'kim', 'an', an); m.bek := null; end if;
  elsif t = 'kip' then
    if p_o->>'kip' = 'telefon' then m.kip := 'telefon'; m.yazan := null; m.okuma := false;
    elsif p_o->>'kip' = 'ekran' then m.kip := 'ekran'; m.yazan := ben; m.okuma := true;
    elsif p_o->>'kip' = 'tek' then if an - (m.gorulme->>rakip)::bigint < 30000 then neden := 'rakip-burada'; else m.kip := 'tek'; m.yazan := ben; m.okuma := false; end if;
    else neden := 'gecersiz'; end if;
  elsif t = 'okuma' then if m.kip <> 'ekran' or m.yazan is distinct from ben then neden := 'yetki'; else m.okuma := coalesce(p_o->'acik' = 'true'::jsonb, false); end if;
  elsif t = 'birak' then
    if m.durum = 'kaydediliyor' then neden := 'kapali';
    elsif m.kip = 'tek' or jsonb_array_length(m.e) = 0 or an - (m.gorulme->>rakip)::bigint >= 30000 then m.durum := 'birakildi'; m.bek := null;
      m.kapanis := jsonb_build_object('ne', case when jsonb_array_length(m.e) > 0 then 'birakildi' when m.acan = ben then 'iptal' else 'olmaz' end, 'kim', ben, 'an', an);
    elsif m.bek is not null then neden := 'beklemede';
    else m.bek := jsonb_build_object('tur', 'birak', 'kim', ben, 'son', an + 90000); end if;
  elsif t = 'olmaz' then                                         -- çağrılan daveti geri çevirir
    if m.acan = ben then neden := 'yetki'; elsif jsonb_array_length(m.e) > 0 then neden := 'geride';
    else m.durum := 'birakildi'; m.bek := null; m.kapanis := jsonb_build_object('ne', 'olmaz', 'kim', ben, 'an', an); end if;
  elsif t = 'gordu' then if (m.gordu->>ben)::bigint = 0 then m.gordu := m.gordu || jsonb_build_object(ben, an); end if;
  elsif t = 'kaydet' then
    if m.durum = 'suruyor' then neden := 'bitmedi';
    elsif m.durum = 'kaydediliyor' and m.izin_c is not null and m.izin_c <> c and an - m.izin_an < 45000 then izin := false;   -- izin başka cihazda
    else m.durum := 'kaydediliyor'; m.izin_c := c; m.izin_an := an; m.bek := null; izin := true; end if;
  elsif t = 'kayit-olmadi' then if m.durum <> 'kaydediliyor' or m.izin_c is distinct from c then neden := 'yetki'; else m.durum := 'bitti'; m.izin_c := null; m.izin_an := null; end if;
  elsif t = 'kaydedildi' then neden := 'bitmedi';                -- dart kaydında görünseydi _son() zaten kapatırdı
  else neden := 'gecersiz'; end if;

  if neden is not null then select * into m from public.ortak_istanbul_canli where id = m.id; return public.ortak_istanbul_canli_cevap(m) || jsonb_build_object('ok', false, 'neden', neden); end if;
  if yeni is not null then
    y := public.ortak_istanbul_canli_hesap(m.baslayan, yeni); if (y->>'bo')::int > 0 and ((y->>'be')::int = 3 or bit is not null) then   -- üç ok şartsa ya da bitiren ok geldiyse sorulmaz
      if (y->>'be')::int = 3 then bit := 3; elsif bit < (y->>'be')::int then m.yak := m.yak || (y->'oyun'); bit := 3; end if;
      yeni := yeni || to_jsonb(-bit); m.son_bitis := an; y := public.ortak_istanbul_canli_hesap(m.baslayan, yeni);
    end if;
    m.ok := null; m.yak := (select coalesce(jsonb_agg(q.v order by q.no), '[]'::jsonb) from jsonb_array_elements(m.yak) with ordinality q(v, no) where (q.v::text)::int < (y->>'s1')::int + (y->>'s2')::int);
    m.e := yeni; m.durum := case when (y->>'kz')::int > 0 then 'bitti' else 'suruyor' end;
    if m.duz->>'n' = '-1' then m.duz := m.duz || jsonb_build_object('n', jsonb_array_length(m.e)); end if;
  end if;
  m.k := m.k || to_jsonb(p_k); if jsonb_array_length(m.k) > 16 then m.k := m.k - 0; end if;
  m.surum := m.surum + 1; m.guncel := an;
  update public.ortak_istanbul_canli set surum = m.surum, baslayan = m.baslayan, m = m.m, son_bitis = m.son_bitis, kip = m.kip, yazan = m.yazan, okuma = m.okuma, e = m.e, g = m.g, bek = m.bek, durum = m.durum, gordu = m.gordu, kapanis = m.kapanis, duz = m.duz, ok = m.ok, yak = m.yak,
         k = m.k, izin_c = m.izin_c, izin_an = m.izin_an, guncel = m.guncel where id = m.id;
  return public.ortak_istanbul_canli_cevap(m) || '{"ok":true}' || case when izin is null then '{}'::jsonb else jsonb_build_object('izin', izin) end;
end $$;

-- istanbul-2.sql'dekinin aynısı; farkları: ev seçiminde iki oyuncu eşit, dökümde yaklaşık leg'ler (y)
create or replace function public.ortak_istanbul_hamle_denetle() returns trigger
  language plpgsql security definer set search_path = ''
as $$
declare
  ben text := public.ortak_istanbul_ben();
  galibiyet int;
  dv bigint;
begin
  if ben is null or auth.uid() is null then
    raise exception 'Bu işlem yalnız iki tarafa açık.';
  end if;
  perform pg_advisory_xact_lock(hashtext('ortak_istanbul_hamleler'));

  new.kim := lower(ben);
  new.ekleyen := ben;
  new.ekleyen_id := auth.uid();
  new.created_at := clock_timestamp();

  if (select count(*) from public.ortak_istanbul_hamleler h
       where h.ekleyen_id = auth.uid() and h.created_at > clock_timestamp() - interval '1 minute') >= 30 then
    raise exception 'Çok sık işlem yapıldı, biraz bekle.';
  end if;

  -- türün gerektirdiği alanlar
  if new.tur not in ('dokum','eski-sonuc','eski-odendi') then new.veri := null; end if;
  if new.tur in ('semt','otel','duello','duello-geri','duello-red') then raise exception 'Oyunun kuralları değişti. Paneli yenile, sonra yeniden dene.'; end if;
  if new.tur in ('simge','big-fish','al') then
    if new.hedef is null or new.semt is null then raise exception 'Eksik bilgi.'; end if;
    new.konan := null; new.baslangic := null;
  elsif new.tur = 'ev-sec' then
    if new.semt is null and new.konan is null then raise exception 'Eksik bilgi.'; end if;
    if new.semt = new.konan then raise exception 'İki ev aynı semtte olamaz.'; end if;
    -- semt: Ferhat'ın evi, konan: Volkan'ın evi. İki oyuncu eşittir: rakibinkini ancak o kendisi daha seçmediyse işaretleyebilir
    if (new.kim = 'volkan' and new.semt is not null and exists (select 1 from public.ortak_istanbul_hamleler h where h.tur = 'ev-sec' and h.kim = 'ferhat' and h.semt is not null))
       or (new.kim = 'ferhat' and new.konan is not null and exists (select 1 from public.ortak_istanbul_hamleler h where h.tur = 'ev-sec' and h.kim = 'volkan' and h.konan is not null)) then raise exception 'Yalnız kendi semtini değiştirebilirsin.'; end if;
    new.hedef := null; new.baslangic := null;
  elsif new.tur in ('al-geri','eski-sonuc-sil','eski-odendi') then
    if coalesce(new.hedef, '') !~ '^[0-9]{1,18}$' then raise exception 'Eksik bilgi.'; end if;
    new.semt := null; new.konan := null; new.baslangic := null;
  elsif new.tur = 'eski-sonuc' then
    new.hedef := null; new.semt := null; new.konan := null; new.baslangic := null;
  else
    if new.baslangic is null then raise exception 'Maçın başlangıç zamanı yok.'; end if;
    new.hedef := null; new.semt := null; new.konan := null;
  end if;

  if new.tur = 'big-fish' then
    if not exists (select 1 from public.ortak_dart_maclar x where x.id::text = new.hedef and x.silindi is not true) then raise exception 'Bu maç yok ya da silinmiş.'; end if;

  elsif new.tur = 'al-geri' then
    if not exists (select 1 from public.ortak_istanbul_hamleler h where h.id = new.hedef::bigint and h.tur = 'al' and h.kim = new.kim and h.created_at > clock_timestamp() - interval '10 minutes') then
      raise exception 'Geri alma süresi geçti.';
    end if;

  elsif new.tur = 'eski-odendi' then
    if not exists (select 1 from public.ortak_istanbul_hamleler h where h.id = new.hedef::bigint and h.tur = 'eski-sonuc')
       or exists (select 1 from public.ortak_istanbul_hamleler h where h.tur = 'eski-sonuc-sil' and h.hedef = new.hedef) then raise exception 'Böyle bir eski maç kaydı yok.'; end if;
    if coalesce(new.veri->>'o', '') !~ '^[01]$' then raise exception 'Eksik bilgi.'; end if;
    new.veri := jsonb_build_object('o', (new.veri->>'o')::int);

  elsif new.tur = 'eski-sonuc-sil' then
    if not exists (select 1 from public.ortak_istanbul_hamleler h where h.id = new.hedef::bigint and h.tur = 'eski-sonuc') then raise exception 'Böyle bir eski maç kaydı yok.'; end if;

  elsif new.tur = 'eski-sonuc' then
    if jsonb_typeof(new.veri) is distinct from 'object' or coalesce(new.veri->>'n', '') !~ '^[1-9][0-9]{0,2}$' or coalesce(new.veri->>'f', '') !~ '^(1?[0-9]|20)$' or coalesce(new.veri->>'v', '') !~ '^(1?[0-9]|20)$'
       or coalesce(new.veri->>'d', '') !~ '^([0-9]{1,6}|1000000)$' or coalesce(new.veri->>'o', '') !~ '^[01]$' or (new.veri->>'f')::int + (new.veri->>'v')::int = 0 then raise exception 'Eski maç bilgisi okunamadı.'; end if;
    if new.veri ? 's' and ((new.veri->>'f')::int >= 5 or (new.veri->>'v')::int >= 5 or new.veri->>'s' <> 'yeni' and not exists (select 1 from public.ortak_dart_seriler s where s.id::text = new.veri->>'s')) then raise exception 'Süren seri bulunamadı.'; end if;
    new.veri := jsonb_build_object('n', (new.veri->>'n')::int, 'f', (new.veri->>'f')::int, 'v', (new.veri->>'v')::int, 'd', (new.veri->>'d')::int, 'o', (new.veri->>'o')::int)
                || case when new.veri ? 's' then jsonb_build_object('s', new.veri->>'s') else '{}'::jsonb end;

  elsif new.tur = 'simge' then
    if not exists (select 1 from public.ortak_dart_seriler s where s.id::text = new.hedef) then
      raise exception 'Böyle bir seri yok.';
    end if;
    select count(*) into galibiyet from public.ortak_dart_maclar x
     where x.seri_id::text = new.hedef and x.silindi is not true and greatest(x.skor1, x.skor2) = 5
       and lower(case when x.skor1 > x.skor2 then x.oyuncu1 else x.oyuncu2 end) = new.kim;
    galibiyet := galibiyet + coalesce((public.ortak_istanbul_eski_skor(new.hedef))[case new.kim when 'ferhat' then 1 else 2 end], 0);
    if galibiyet < 5 then raise exception 'Bu seriyi sen kazanmadın.'; end if;

  elsif new.tur in ('al','ev-sec') then
    if new.tur = 'al' and new.hedef !~ '^(1[0-2]|[1-9])$' then raise exception 'Otel sayısı geçersiz.'; end if;
    -- En son 'ilk-oyun' 6 saatten yeniyse, bırakılmadıysa ve o maç henüz kaydedilmediyse kilit açıktır
    if exists (
      select 1 from (
        select h.id, h.baslangic, h.created_at from public.ortak_istanbul_hamleler h
         where h.tur = 'ilk-oyun' order by h.id desc limit 1
      ) k
      where k.created_at > clock_timestamp() - interval '6 hours'
        and not exists (select 1 from public.ortak_istanbul_hamleler b
                         where b.tur = 'mac-birakildi' and b.id > k.id and b.baslangic = k.baslangic)
        and not exists (select 1 from public.ortak_dart_maclar x
                         where date_trunc('milliseconds', x.baslangic::timestamptz) = date_trunc('milliseconds', k.baslangic))
    ) then
      raise exception 'Set sürüyor; satın alma set bitince açılır.';
    end if;

  elsif new.tur = 'ilk-oyun' then
    -- bitmiş bir maça sonradan "ilk oyun" yazılamaz
    if exists (select 1 from public.ortak_dart_maclar x
                where date_trunc('milliseconds', x.baslangic::timestamptz) = date_trunc('milliseconds', new.baslangic)
                  and x.bitis::timestamptz < clock_timestamp() - interval '2 minutes') then
      raise exception 'Bu maç çoktan bitmiş.';
    end if;

  elsif new.tur = 'dokum' then
    if new.veri is null or jsonb_typeof(new.veri) <> 'object' or new.veri->>'s' is distinct from '1'
       or jsonb_typeof(new.veri->'l') is distinct from 'array' or jsonb_array_length(new.veri->'l') not between 1 and 9 then
      raise exception 'Maçın dökümü okunamadı.';
    end if;
    if exists (select 1 from public.ortak_dart_maclar x
                where date_trunc('milliseconds', x.baslangic::timestamptz) = date_trunc('milliseconds', new.baslangic)) then
      raise exception 'Bu maç zaten kaydedilmiş; dökümü sonradan eklenemez.';
    end if;
    -- izleyici seçimleri istemciden OKUNMAZ; yalnız o maça bağlı davetin kaydından eklenir
    if (new.veri ? 'm' and jsonb_typeof(new.veri->'m') <> 'object') or (new.veri ? 'd' and jsonb_typeof(new.veri->'d') <> 'array') or (new.veri ? 'x' and jsonb_typeof(new.veri->'x') <> 'array')
       or (new.veri ? 'y' and (jsonb_typeof(new.veri->'y') <> 'array' or jsonb_array_length(new.veri->'y') > 9 or exists (select 1 from jsonb_array_elements(new.veri->'y') q(v) where q.v::text !~ '^[0-8]$'))) then raise exception 'Maçın dökümü okunamadı.'; end if;
    new.veri := (select jsonb_object_agg(q.k, q.v) from jsonb_each(new.veri) q(k, v) where q.k in ('s','p','l','f','m','d','x','y') and jsonb_typeof(q.v) <> 'null');
    select d.id into dv from public.ortak_istanbul_davetler d
     where d.mac_baslangic = floor(extract(epoch from new.baslangic) * 1000)::bigint and not d.iptal order by d.id desc limit 1;
    if dv is not null and exists (select 1 from public.ortak_istanbul_izleyiciler i where i.davet_id = dv) then
      new.veri := new.veri || jsonb_build_object('i', public.ortak_istanbul_davet_sayi(dv), 'a', public.ortak_istanbul_davet_adlar(dv));
    end if;
  end if;

  return new;
end $$;

-- istanbul-2.sql'dekinin aynısı (hız sınırı tablosu bir saatte boşalır, sohbet kalır)
create or replace function public.ortak_istanbul_izle_mesaj(p_kod text, p_kimlik text, p_metin text) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
declare d public.ortak_istanbul_davetler; i public.ortak_istanbul_izleyiciler; y text; neden_ text; t timestamptz := clock_timestamp();
begin
  if p_kod is null or p_kod !~ '^[A-Za-z0-9_-]{22}$' then return jsonb_build_object('ok', false, 'neden', 'davet-yok'); end if;
  select * into d from public.ortak_istanbul_davetler where ozet = public.ortak_istanbul_ozet(p_kod) and not iptal and kapanir > t;
  if not found then return jsonb_build_object('ok', false, 'neden', 'davet-yok'); end if;
  if p_kimlik is null or p_kimlik !~ '^[A-Za-z0-9_-]{22}$' then return jsonb_build_object('ok', false, 'neden', 'gecersiz'); end if;
  if d.yayin is null or d.bitti then return jsonb_build_object('ok', false, 'neden', 'mac-yok'); end if;
  if d.mesaj_kapali then return jsonb_build_object('ok', false, 'neden', 'kapali'); end if;
  select * into i from public.ortak_istanbul_izleyiciler where davet_id = d.id and kimlik = public.ortak_istanbul_ozet(p_kimlik) for update;      -- aynı kişinin iki isteği sırayla
  if not found then return jsonb_build_object('ok', false, 'neden', 'secilmedi'); end if;
  if p_metin is null or char_length(p_metin) > 400 then return jsonb_build_object('ok', false, 'neden', 'gecersiz'); end if;
  y := btrim(regexp_replace(normalize(p_metin, nfkc), '\s+', ' ', 'g')); neden_ := public.ortak_istanbul_mesaj_nedeni(y);
  if neden_ is null and i.sus then neden_ := 'uygunsuz'; end if;                      -- susturulan kişi susturulduğunu öğrenmez
  if neden_ is null and ((select count(*) from public.ortak_istanbul_mesajlar where kimden = i.id and an > t - interval '60 seconds') >= 5
     or exists (select 1 from public.ortak_istanbul_mesajlar where kimden = i.id and an > t - interval '8 seconds')) then neden_ := 'hizli'; end if;
  if neden_ is null and (select count(*) from public.ortak_istanbul_mesajlar where davet_id = d.id and an > t - interval '60 seconds') >= 120 then neden_ := 'kalabalik'; end if;
  if neden_ is not null then return jsonb_build_object('ok', false, 'neden', neden_); end if;
  insert into public.ortak_istanbul_mesajlar (davet_id, kimden, metin, an) values (d.id, i.id, y, t);
  delete from public.ortak_istanbul_mesajlar where an < t - interval '1 hour';   -- kalıcı olan ortak_istanbul_sohbet'tir
  return jsonb_build_object('ok', true);
end $$;

-- ============================ 6. İŞLEV İZİNLERİ ============================
-- Yeni işlevlerin hiçbiri doğrudan çağrılamaz; yalnız izni zaten olan canli_yaz, canli_bak ve davet_yay içinden çalışır
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as ad from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('ortak_istanbul_siradaki_plan','ortak_istanbul_canli_son','ortak_istanbul_canli_cevap','ortak_istanbul_sohbete_yaz','ortak_istanbul_mesaj_eki',
              'ortak_istanbul_kaydet_degisiklik','ortak_istanbul_dart_izle','ortak_istanbul_hamle_izle','ortak_istanbul_ek_is','ortak_istanbul_hamle_denetle') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.ad);
  end loop;
end $$;
revoke all on function public.ortak_istanbul_canli_yaz(bigint, int, text, jsonb), public.ortak_istanbul_izle_mesaj(text, text, text) from public, anon, authenticated;
grant execute on function public.ortak_istanbul_canli_yaz(bigint, int, text, jsonb) to authenticated;
grant execute on function public.ortak_istanbul_izle_mesaj(text, text, text) to anon, authenticated;

commit;

-- Ekranda görünecek tek satır: kaç eski mesaj bulundu ve yedekte kaç maç var
select (select count(*) from public.ortak_istanbul_sohbet) as sohbetteki_mesaj, (select count(*) from public.ortak_yedek_4_dart_maclar) as yedekteki_mac, 'tamam' as sonuc;
