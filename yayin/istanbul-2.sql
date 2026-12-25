-- İstanbul oyunu · ikinci yayın. GERÇEK VERİTABANINDA ÇALIŞTIRILMADI; yerelde sınandı: node inceleme/sql-dene.mjs
-- Önce yayin/istanbul.sql çalışmış olmalı. İkinci kez çalıştırmak zarar vermez; oyun kaydı silinmez.
-- (Yalnız izleyicilerin takma adı, izleme saatleri ve davetiye görseli maçtan sonra en geç 24 saatte silinir; dökümdeki taraftar adları kalır.)
-- DİKKAT: yayin/istanbul.sql bundan SONRA yeniden çalıştırılırsa eski işlevler geri gelir; ardından bu dosya yine çalıştırılır.
-- Bu dosya çalışmadan yeni modül yayınlanırsa oyun eskisi gibi çalışır, yalnız yeni düğmeler görünmez.
-- Geri alma: yayin/istanbul-geri-al.sql (bütün oyunu kapatır, kayıt silinmez).

begin;

do $$ begin
  if to_regclass('public.ortak_istanbul_canli') is null then raise exception 'Önce yayin/istanbul.sql çalıştırılmalı.'; end if;
end $$;

-- ============================ 1. DAVETLER ============================
-- gordu: davet o tarafın ekranında ilk ne zaman göründü · kapanis: neden, kim, ne zaman kapandı (bir gün listede soluk durur)
alter table public.ortak_istanbul_canli add column if not exists gordu jsonb not null default '{"ferhat":0,"volkan":0}';
alter table public.ortak_istanbul_canli add column if not exists kapanis jsonb;
-- duz: rakip attıktan sonra düzeltilen tur ya da elle verilen sıra (öbür ekran tek dokunuşla geri alır)
-- m: maç başı ekranı (Büyük Maç cevapları, sınır düellosuna itiraz, otel düellosu teklifleri); ilk atışla kilitlenir
alter table public.ortak_istanbul_canli add column if not exists duz jsonb;
alter table public.ortak_istanbul_canli add column if not exists m jsonb not null default '{"oy":{},"t":[]}' check (octet_length(m::text) <= 4000);
-- Panelin canlı maçı en son sorduğu an: hiç sormadıysa o taraf eski panel kullanıyor olabilir
create table if not exists public.ortak_istanbul_panel (kim text primary key check (kim in ('ferhat','volkan')), an bigint not null);
alter table public.ortak_istanbul_panel enable row level security;
revoke all on public.ortak_istanbul_panel from public, anon, authenticated;
create or replace function public.ortak_istanbul_panel_gorundu(p_kim text, p_an bigint) returns void language sql volatile set search_path = ''
as $$ insert into public.ortak_istanbul_panel as p (kim, an) values (p_kim, p_an) on conflict (kim) do update set an = excluded.an where excluded.an - p.an >= 60000 $$;
create or replace function public.ortak_istanbul_paneller() returns jsonb language sql volatile set search_path = ''
as $$ select '{"ferhat":0,"volkan":0}'::jsonb || coalesce(jsonb_object_agg(p.kim, p.an), '{}'::jsonb) from public.ortak_istanbul_panel p $$;

-- ============================ 2. ORTAK CANLI MAÇ (src/ortak/istanbul/canli.ts ile aynı) ============================
-- Bu puan üç double (d) / üç triple (t) olabilir mi; 170 ve 180 zaten bellidir, işaretlenmez
create or replace function public.ortak_istanbul_ozel_olur(p int, x text) returns boolean language sql immutable set search_path = ''
as $$ select coalesce(p not in (170, 180) and ((x = 't' and p between 9 and 180 and p % 3 = 0) or (x = 'd' and p % 2 = 0 and (p between 6 and 140 or p = 150))), false) $$;

-- Atış sırasından skor; sıra kurala uymuyorsa null. {"t":"sira"}: sıra elle çevrildi · {"t":"x"}: son tur üç double/triple · eski sürümün fırsat kaydı atlanır
create or replace function public.ortak_istanbul_canli_hesap(p_ba int, p_e jsonb) returns jsonb
  language plpgsql immutable set search_path = ''
as $$
declare s int[] := array[0, 0]; k int[] := array[501, 501]; l int[] := array[-1, -1]; sira int := p_ba; oyun int := 0; tur int := 0;
        bo int := 0; be int := 0; kz int := 0; i int := -1; x jsonb; once jsonb; n int; r int; sp int := 0;
begin
  for x in select t.v from jsonb_array_elements(p_e) with ordinality as t(v, no) order by t.no loop
    i := i + 1;
    if jsonb_typeof(x) = 'object' and x->>'t' = 'x' then
      if bo > 0 or once is null or jsonb_typeof(once) <> 'number' or ((once::text)::int < 0 and (once::text)::int <> -3) or not public.ortak_istanbul_ozel_olur(sp, x->>'x') then return null; end if;
      once := x; continue;
    end if;
    if kz > 0 then return null; end if;
    if jsonb_typeof(x) = 'object' then
      if bo > 0 then return null; end if;
      if x->>'t' = 'sira' then sira := 3 - sira; elsif coalesce(x->>'t', '') not in ('duello', 'kira') or (x->>'o') is distinct from oyun::text then return null; end if;
      once := x; continue;
    end if;
    if jsonb_typeof(x) <> 'number' or x::text !~ '^-?\d{1,3}$' then return null; end if;
    n := (x::text)::int; once := x;
    if n >= 0 then
      if bo > 0 or not public.ortak_istanbul_tur_puani(n) then return null; end if;
      l[sira] := i; tur := tur + 1; r := k[sira] - n; sp := n;
      if r < 0 or r = 1 or (r = 0 and public.ortak_istanbul_en_az_ok(n) = 0) then sp := 0; sira := 3 - sira;   -- patladı
      elsif r = 0 then k[sira] := 0; bo := sira; be := public.ortak_istanbul_en_az_ok(n);
      else k[sira] := r; sira := 3 - sira; end if;
    else
      if n < -3 or bo = 0 or -n < be then return null; end if;
      s[bo] := s[bo] + 1;
      if s[bo] >= 5 then kz := bo;
      else oyun := oyun + 1; tur := 0; k := array[501, 501]; sira := case when oyun % 2 = 1 then 3 - p_ba else p_ba end; end if;
      bo := 0; be := 0;
    end if;
  end loop;
  return jsonb_build_object('s1', s[1], 's2', s[2], 'k1', k[1], 'k2', k[2], 'sira', sira, 'oyun', oyun, 'tur', tur, 'bo', bo, 'be', be, 'kz', kz, 'l1', l[1], 'l2', l[2]);
end $$;

-- i. turun puanını değiştirir; sonraki olayları kurala uyduğu sürece korur, uymayan ilkinde keser. Geçersizse null
create or replace function public.ortak_istanbul_canli_duzelt(p_ba int, p_e jsonb, p_i int, p_p int) returns jsonb
  language plpgsql immutable set search_path = ''
as $$
declare y jsonb; d jsonb; q jsonb; h jsonb; x jsonb; z jsonb; atan int; j int;
begin
  if public.ortak_istanbul_canli_hesap(p_ba, public.ortak_istanbul_dilim(p_e, p_i)) is null or jsonb_typeof(p_e->p_i) is distinct from 'number' or (p_e->>p_i)::int < 0 then return null; end if;
  y := public.ortak_istanbul_dilim(p_e, p_i) || to_jsonb(p_p); d := public.ortak_istanbul_canli_hesap(p_ba, y); if d is null then return null; end if;
  h := public.ortak_istanbul_canli_hesap(p_ba, public.ortak_istanbul_dilim(p_e, p_i + 1)); atan := case when (h->>'bo')::int > 0 then null else (h->>'sira')::int end;
  for j in p_i + 1 .. jsonb_array_length(p_e) - 1 loop
    x := p_e->j; z := y || jsonb_build_array(x);
    if jsonb_typeof(x) = 'object' and x->>'t' = 'x' and j <= p_i + 2 then if public.ortak_istanbul_canli_hesap(p_ba, z) is not null then y := z; end if; continue; end if;   -- işaret yeni puana uymuyorsa düşer
    if jsonb_typeof(x) = 'number' and (x::text)::int >= 0 and (atan is null or (d->>'sira')::int <> atan) then exit; end if;
    q := public.ortak_istanbul_canli_hesap(p_ba, z); if q is null then exit; end if;
    y := z; d := q; h := public.ortak_istanbul_canli_hesap(p_ba, public.ortak_istanbul_dilim(p_e, j + 1)); atan := case when (h->>'bo')::int > 0 then null else (h->>'sira')::int end;
  end loop;
  return y;
end $$;

-- Sırayı çevirir; hemen önce de çevrildiyse ikisi birbirini götürür
create or replace function public.ortak_istanbul_cevir(p_e jsonb) returns jsonb language sql immutable set search_path = ''
as $$ select case when p_e->-1->>'t' = 'sira' then p_e - (jsonb_array_length(p_e) - 1) else p_e || '[{"t":"sira"}]'::jsonb end $$;
-- Son puan öbür oyuncunun olursa sıra; kurala uymuyorsa null
create or replace function public.ortak_istanbul_son_diger(p_ba int, p_e jsonb) returns jsonb
  language plpgsql immutable set search_path = ''
as $$
declare d jsonb := public.ortak_istanbul_canli_hesap(p_ba, p_e); q jsonb; y jsonb; i int;
begin
  i := greatest((d->>'l1')::int, (d->>'l2')::int);
  if d is null or i < 0 or (d->>'tur')::int = 0 or (d->>'bo')::int > 0 or (d->>'kz')::int > 0 then return null; end if;
  y := public.ortak_istanbul_cevir(public.ortak_istanbul_dilim(p_e, i))
       || (select coalesce(jsonb_agg(t.v order by t.no), '[]'::jsonb) from jsonb_array_elements(p_e) with ordinality as t(v, no) where t.no > i and t.v->>'t' is distinct from 'sira');
  q := public.ortak_istanbul_canli_hesap(p_ba, y);
  return case when q is not null and (q->>'bo')::int = 0 and q->'oyun' = d->'oyun' then y end;
end $$;

-- Son maç (kilitleyerek); süresi geçen soru, bayat maç ve dart kaydında görünen maç burada işlenir. Yoksa id null
create or replace function public.ortak_istanbul_canli_son() returns public.ortak_istanbul_canli
  language plpgsql security definer set search_path = ''
as $$
declare m public.ortak_istanbul_canli; an bigint := public.ortak_istanbul_simdi(); ilk int; bos public.ortak_istanbul_canli;
begin
  select * into m from public.ortak_istanbul_canli order by id desc limit 1 for update;
  if not found then return bos; end if;
  ilk := m.surum;
  if m.bek is not null and (m.bek->>'son')::bigint <= an then m.bek := null; m.surum := m.surum + 1; end if;
  if m.durum in ('suruyor','bitti','kaydediliyor') and an - m.guncel > 21600000 then m.durum := 'birakildi'; m.bek := null; m.kapanis := jsonb_build_object('ne', 'bayat', 'kim', null, 'an', m.guncel + 21600000); m.surum := m.surum + 1; end if;
  if m.durum in ('bitti','kaydediliyor') and exists (select 1 from public.ortak_dart_maclar d where public.ortak_istanbul_ms(d.baslangic) = m.baslangic) then
    m.durum := 'kaydedildi'; m.bek := null; m.kapanis := jsonb_build_object('ne', 'kaydedildi', 'kim', null, 'an', an); m.guncel := an; m.surum := m.surum + 1;
  end if;
  if m.surum <> ilk then update public.ortak_istanbul_canli set bek = m.bek, durum = m.durum, kapanis = m.kapanis, guncel = m.guncel, surum = m.surum where id = m.id; end if;
  if m.durum in ('suruyor','bitti','kaydediliyor') or an - m.guncel < 120000 then return m; end if;
  return bos;
end $$;

create or replace function public.ortak_istanbul_canli_cevap(m public.ortak_istanbul_canli) returns jsonb language sql volatile set search_path = ''
as $$ select jsonb_build_object('simdi', t.an, 's', 2, 'ben', lower(public.ortak_istanbul_ben()), 'panel', public.ortak_istanbul_paneller(), 'mac', case when m.id is null then null else
  jsonb_build_object('id', m.id, 'surum', m.surum, 'b', m.baslangic, 'z', m.son_bitis, 'ba', m.baslayan, 'u', m.deger, 'acan', m.acan, 'kip', m.kip, 'yazan', m.yazan,
                     'okuma', m.okuma, 'e', m.e, 'g', m.g, 'bek', m.bek, 'durum', m.durum, 'gorulme', m.gorulme, 'gordu', m.gordu, 'kapanis', m.kapanis, 'duz', m.duz, 'm', m.m) end,
  'kapanan', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'b', x.baslangic, 'acan', x.acan, 'skor', jsonb_build_array((x.h->>'s1')::int, (x.h->>'s2')::int), 'kapanis', x.kapanis) order by x.id desc), '[]'::jsonb)
                from (select c.id, c.baslangic, c.acan, c.kapanis, public.ortak_istanbul_canli_hesap(c.baslayan, c.e) as h from public.ortak_istanbul_canli c
                       where c.kapanis is not null and t.an - (c.kapanis->>'an')::bigint < 86400000 order by c.id desc limit 5) x))
  from (select public.ortak_istanbul_simdi() as an) t $$;

create or replace function public.ortak_istanbul_canli_bak(p_surum int default null, p_gor boolean default false) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
declare ben text := lower(public.ortak_istanbul_ben()); m public.ortak_istanbul_canli; an bigint := public.ortak_istanbul_simdi();
begin
  if ben is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  perform public.ortak_istanbul_panel_gorundu(ben, an); m := public.ortak_istanbul_canli_son();
  if m.id is not null and p_gor and m.durum in ('suruyor','bitti','kaydediliyor') and an - (m.gorulme->>ben)::bigint >= 2000 then
    m.gorulme := m.gorulme || jsonb_build_object(ben, an); update public.ortak_istanbul_canli set gorulme = m.gorulme where id = m.id;
  end if;
  if m.id is not null and p_surum = m.surum then return jsonb_build_object('simdi', an, 'mac', null, 'degismedi', true, 'gorulme', m.gorulme, 'panel', public.ortak_istanbul_paneller()); end if;
  return public.ortak_istanbul_canli_cevap(m);
end $$;

create or replace function public.ortak_istanbul_canli_ac(p_ba int, p_kip text, p_u int) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
declare ben text := lower(public.ortak_istanbul_ben()); m public.ortak_istanbul_canli; an bigint;
begin
  if ben is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  perform pg_advisory_xact_lock(hashtext('ortak_istanbul_canli')); m := public.ortak_istanbul_canli_son(); an := public.ortak_istanbul_simdi(); perform public.ortak_istanbul_panel_gorundu(ben, an);
  if m.id is not null and m.durum in ('suruyor','bitti','kaydediliyor') then
    m.gorulme := m.gorulme || jsonb_build_object(ben, an);
    if jsonb_array_length(m.e) = 0 and m.acan = ben and p_ba in (1, 2) and p_ba <> m.baslayan then m.baslayan := p_ba; m.surum := m.surum + 1; end if; -- daha atış yoksa açan, kimin başladığını değiştirebilir
    update public.ortak_istanbul_canli set gorulme = m.gorulme, baslayan = m.baslayan, surum = m.surum where id = m.id;
    return public.ortak_istanbul_canli_cevap(m) || '{"ok":true,"vardi":true}';
  end if;
  if p_ba is null or p_ba not in (1, 2) or p_kip is null or p_kip not in ('telefon','ekran') or p_u is null or p_u not between 1 and 9999999 then
    return public.ortak_istanbul_canli_cevap(m) || '{"ok":false,"neden":"gecersiz"}';
  end if;
  if (select count(*) from public.ortak_istanbul_canli c where c.baslangic > an - 3600000) >= 60 then raise exception 'Çok sık maç açıldı, biraz bekle.'; end if;
  -- sürüm maçtan maça da artar: eski maçın sürümüyle çakışırsa öbür panel yeni daveti görmezdi
  insert into public.ortak_istanbul_canli (surum, gordu, baslangic, son_bitis, baslayan, deger, acan, kip, yazan, okuma, gorulme, guncel)
    values (coalesce((select c.surum from public.ortak_istanbul_canli c order by c.id desc limit 1), 0) + 1, '{"ferhat":0,"volkan":0}'::jsonb || jsonb_build_object(ben, an), an, an, p_ba, p_u, ben, p_kip, case when p_kip = 'ekran' then ben end, p_kip = 'ekran', '{"ferhat":0,"volkan":0}'::jsonb || jsonb_build_object(ben, an), an) returning * into m;
  return public.ortak_istanbul_canli_cevap(m) || '{"ok":true}';
end $$;

create or replace function public.ortak_istanbul_canli_yaz(p_mac bigint, p_n int, p_k text, p_o jsonb) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
declare ben text := lower(public.ortak_istanbul_ben()); rakip text; m public.ortak_istanbul_canli; an bigint; c text; t text := p_o->>'t';
        d jsonb; sira int; bo int; be int; kz int; oyun int; tur int; l1 int; l2 int; no int; son_tur int; ben_son int; kim_yazar text; hepsi boolean;
        neden text; izin boolean; yeni jsonb; y jsonb; p int; i int; en int; kim text; x text; tk jsonb; r int;
begin
  if ben is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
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

  if m.durum in ('suruyor','bitti','kaydediliyor') and m.bek is not null and m.bek->>'tur' <> 'birak' then m.bek := null; end if;   -- eski sürümün sorusu
  if m.durum not in ('suruyor','bitti','kaydediliyor') then neden := 'kapali';
  elsif t in ('atis','bitti','geri','duzelt','ozel','sira','son-diger','duzelt-geri') and m.durum = 'kaydediliyor' then neden := 'kapali';
  elsif t in ('atis','bitti','geri','duzelt','ozel','sira','son-diger','duzelt-geri') and p_n is distinct from jsonb_array_length(m.e) then neden := 'geride';
  elsif t in ('bas-oy','teklif','teklif-sil','itiraz') and jsonb_array_length(m.e) > 0 then neden := 'geride';   -- ilk atışla kilitlenir
  elsif t = 'atis' then
    if kz > 0 or bo > 0 then neden := 'geride';
    elsif coalesce(kim_yazar, case sira when 1 then 'ferhat' else 'volkan' end) <> ben then neden := 'sira-degil';
    elsif not public.ortak_istanbul_tur_puani(p) then neden := 'puan';
    elsif jsonb_array_length(m.e) >= 900 then neden := 'gecersiz';
    else
      yeni := m.e || to_jsonb(p); if m.duz ? 'ne' or m.duz->>'kim' <> (case sira when 1 then 'ferhat' else 'volkan' end) then m.duz := null; end if;
      x := case when p_o->>'x' in ('d','t') then p_o->>'x' end; y := public.ortak_istanbul_canli_hesap(m.baslayan, yeni);
      if (y->>'be')::int = 3 or ((y->>'bo')::int > 0 and public.ortak_istanbul_ozel_olur(p, x)) then yeni := yeni || to_jsonb(-3); m.son_bitis := an; end if;
      if x is not null and public.ortak_istanbul_canli_hesap(m.baslayan, yeni || jsonb_build_array(jsonb_build_object('t', 'x', 'x', x))) is not null then yeni := yeni || jsonb_build_array(jsonb_build_object('t', 'x', 'x', x)); end if;
    end if;
  elsif t = 'bitti' then
    en := case when jsonb_typeof(p_o->'ok') = 'number' and p_o->>'ok' ~ '^[1-3]$' then (p_o->>'ok')::int end;
    if bo = 0 then neden := 'geride';
    elsif coalesce(kim_yazar, case bo when 1 then 'ferhat' else 'volkan' end) <> ben then neden := 'sira-degil';
    elsif en is null or en < be then neden := 'ok';
    else m.son_bitis := an; yeni := m.e || to_jsonb(-en); end if;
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
        m.duz := jsonb_build_object('kim', case when i = l1 then 'ferhat' else 'volkan' end, 'i', i, 'eski', m.e->i, 'yeni', p, 'once', m.e, 'n', -1);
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
      m.duz := jsonb_build_object('kim', ben, 'i', -1, 'eski', 3 - en, 'yeni', en, 'once', m.e, 'n', 0, 'ne', 'sira');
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
      if yeni is null then neden := 'gecersiz'; else m.duz := null; end if;
    end if;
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
    y := public.ortak_istanbul_canli_hesap(m.baslayan, yeni); if (y->>'be')::int = 3 then yeni := yeni || to_jsonb(-3); m.son_bitis := an; y := public.ortak_istanbul_canli_hesap(m.baslayan, yeni); end if;   -- üç ok şart: sorulmaz
    m.e := yeni; m.durum := case when (y->>'kz')::int > 0 then 'bitti' else 'suruyor' end;
    if m.duz->>'n' = '-1' then m.duz := m.duz || jsonb_build_object('n', jsonb_array_length(m.e)); end if;
  end if;
  m.k := m.k || to_jsonb(p_k); if jsonb_array_length(m.k) > 16 then m.k := m.k - 0; end if;
  m.surum := m.surum + 1; m.guncel := an;
  update public.ortak_istanbul_canli set surum = m.surum, baslayan = m.baslayan, m = m.m, son_bitis = m.son_bitis, kip = m.kip, yazan = m.yazan, okuma = m.okuma, e = m.e, g = m.g, bek = m.bek, durum = m.durum, gordu = m.gordu, kapanis = m.kapanis, duz = m.duz,
         k = m.k, izin_c = m.izin_c, izin_an = m.izin_an, guncel = m.guncel where id = m.id;
  return public.ortak_istanbul_canli_cevap(m) || '{"ok":true}' || case when izin is null then '{}'::jsonb else jsonb_build_object('izin', izin) end;
end $$;

-- ============================ 3. HAMLELER: evler, satın alma, eski sonuçlar ============================
-- Eski türler listede kalır (kayıtlar okunur), yenisi yazılamaz.
alter table public.ortak_istanbul_hamleler drop constraint if exists ortak_istanbul_hamleler_tur_check;
alter table public.ortak_istanbul_hamleler add constraint ortak_istanbul_hamleler_tur_check check (tur in ('semt','otel','simge','duello','duello-geri','duello-red','ilk-oyun','mac-birakildi','dokum',
  'ev-sec','al','al-geri','big-fish','eski-sonuc','eski-sonuc-sil','eski-odendi'));
-- Süren seri eski skordan başlıyorsa o skor {Ferhat, Volkan}; yoksa boş. 'yeni': kayıttan sonra açılan ilk seri
create or replace function public.ortak_istanbul_eski_skor(p_seri text) returns int[]
  language sql stable security definer set search_path = ''
as $$
  select array[(h.veri->>'f')::int, (h.veri->>'v')::int] from public.ortak_istanbul_hamleler h
   where h.tur = 'eski-sonuc' and not exists (select 1 from public.ortak_istanbul_hamleler x where x.tur = 'eski-sonuc-sil' and x.hedef = h.id::text)
     and p_seri = case when h.veri->>'s' = 'yeni' then
           (select s.id::text from public.ortak_dart_seriler s where (to_jsonb(s)->>'created_at')::timestamptz > h.created_at order by (to_jsonb(s)->>'no')::int limit 1)
         else h.veri->>'s' end
   order by h.id limit 1
$$;
-- Eski skordan başlayan seri 5'e gelince sıradaki set yeni seri açar (dart kaydı seriyi yalnız kendi setleriyle sayar).
-- Dart kaydının kendi tetikleyicisinden sonra çalışsın diye adı zz ile başlar; burada bir aksilik olursa set yine kaydedilir.
create or replace function public.ortak_istanbul_seri_gecis() returns trigger
  language plpgsql security definer set search_path = ''
as $$
declare e int[]; f int; v int; yeni public.ortak_dart_maclar.seri_id%type;
begin
  if new.seri_id is null then return new; end if;
  e := public.ortak_istanbul_eski_skor(new.seri_id::text); if e is null then return new; end if;
  select count(*) filter (where lower(case when x.skor1 > x.skor2 then x.oyuncu1 else x.oyuncu2 end) = 'ferhat'),
         count(*) filter (where lower(case when x.skor1 > x.skor2 then x.oyuncu1 else x.oyuncu2 end) = 'volkan')
    into f, v from public.ortak_dart_maclar x where x.seri_id = new.seri_id and x.silindi is not true;
  if greatest(e[1] + f, e[2] + v) < 5 then return new; end if;
  insert into public.ortak_dart_seriler (no, oyuncu1, oyuncu2, mac_degeri)
    select (select max(q.no) + 1 from public.ortak_dart_seriler q), s.oyuncu1, s.oyuncu2, coalesce((to_jsonb(new)->>'oyun_ucreti')::int, s.mac_degeri)
      from public.ortak_dart_seriler s where s.id = new.seri_id returning id into yeni;
  if yeni is not null then new.seri_id := yeni; end if;
  return new;
exception when others then raise warning 'Yeni seri açılamadı: %', sqlerrm; return new;
end $$;
drop trigger if exists zz_ortak_istanbul_seri_gecis on public.ortak_dart_maclar;
create trigger zz_ortak_istanbul_seri_gecis before insert on public.ortak_dart_maclar for each row execute function public.ortak_istanbul_seri_gecis();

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
    if new.kim = 'volkan' and new.semt is not null then raise exception 'Yalnız kendi semtini değiştirebilirsin.'; end if;
    if new.semt = new.konan then raise exception 'İki ev aynı semtte olamaz.'; end if;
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
    if (new.veri ? 'm' and jsonb_typeof(new.veri->'m') <> 'object') or (new.veri ? 'd' and jsonb_typeof(new.veri->'d') <> 'array') or (new.veri ? 'x' and jsonb_typeof(new.veri->'x') <> 'array') then raise exception 'Maçın dökümü okunamadı.'; end if;
    new.veri := (select jsonb_object_agg(q.k, q.v) from jsonb_each(new.veri) q(k, v) where q.k in ('s','p','l','f','m','d','x') and jsonb_typeof(q.v) <> 'null');
    select d.id into dv from public.ortak_istanbul_davetler d
     where d.mac_baslangic = floor(extract(epoch from new.baslangic) * 1000)::bigint and not d.iptal order by d.id desc limit 1;
    if dv is not null and exists (select 1 from public.ortak_istanbul_izleyiciler i where i.davet_id = dv) then
      new.veri := new.veri || jsonb_build_object('i', public.ortak_istanbul_davet_sayi(dv), 'a', public.ortak_istanbul_davet_adlar(dv));
    end if;
  end if;

  return new;
end $$;

-- ============================ 6. DAVETİYE (GOREV-5, bölüm 7i) ============================
-- Kaynak görseller bir kez panelden yüklenir: iki oyuncunun fotoğrafı ve dört hazır görsel. Yalnız iki taraf okur, istenince silinir.
create table if not exists public.ortak_istanbul_gorseller (
  ad   text primary key check (ad in ('ferhat','volkan','yatay','dikey','yatay-final','dikey-final')),
  veri text not null check (char_length(veri) <= 490000 and veri ~ '^/9j/[A-Za-z0-9+/]+={0,2}$'),          -- JPEG, base64
  kim  text not null,
  an   timestamptz not null default clock_timestamp()
);
-- Bir davetin davetiyesi: bağlantının önizlemesi (yatay) ve sayfada görünen dikey hali. Adresindeki gizli kodun yalnız özeti durur
create table if not exists public.ortak_istanbul_davetiyeler (
  davet_id bigint primary key references public.ortak_istanbul_davetler(id),
  ozet     text not null unique,
  yatay    text check (char_length(yatay) <= 400000 and yatay ~ '^/9j/[A-Za-z0-9+/]+={0,2}$'),
  dikey    text check (char_length(dikey) <= 490000 and dikey ~ '^/9j/[A-Za-z0-9+/]+={0,2}$')
);
alter table public.ortak_istanbul_gorseller enable row level security;
alter table public.ortak_istanbul_davetiyeler enable row level security;
revoke all on public.ortak_istanbul_gorseller, public.ortak_istanbul_davetiyeler from public, anon, authenticated;
alter table public.ortak_istanbul_davetler add column if not exists saat timestamptz;      -- söylenen başlama saati; yalnız sayfada yazar

-- Davetin en geç kapanacağı an: açıldıktan 12 saat, saat söylendiyse o saatten 6 saat sonra
create or replace function public.ortak_istanbul_davet_azami(p_acildi timestamptz, p_saat timestamptz) returns timestamptz
  language sql immutable set search_path = '' as $$ select greatest(p_acildi + interval '12 hours', p_saat + interval '6 hours') $$;

create or replace function public.ortak_istanbul_gorsel_liste() returns jsonb
  language plpgsql stable security definer set search_path = ''
as $$
begin
  if public.ortak_istanbul_ben() is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('ad', g.ad, 'an', public.ortak_istanbul_ms(g.an)) order by g.ad collate "C") from public.ortak_istanbul_gorseller g), '[]'::jsonb);
end $$;
create or replace function public.ortak_istanbul_gorsel_oku(p_ad text) returns text
  language plpgsql stable security definer set search_path = ''
as $$
begin
  if public.ortak_istanbul_ben() is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  return (select g.veri from public.ortak_istanbul_gorseller g where g.ad = p_ad);
end $$;
-- p_veri boşsa siler
create or replace function public.ortak_istanbul_gorsel_yaz(p_ad text, p_veri text) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
declare ben text := lower(public.ortak_istanbul_ben());
begin
  if ben is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  if p_ad is null or p_ad not in ('ferhat','volkan','yatay','dikey','yatay-final','dikey-final') or (p_veri is not null and (char_length(p_veri) not between 100 and 490000 or p_veri !~ '^/9j/[A-Za-z0-9+/]+={0,2}$')) then raise exception 'Görsel geçersiz.'; end if;
  if p_ad in ('ferhat','volkan') and p_ad <> ben then raise exception 'Herkes yalnız kendi fotoğrafını değiştirebilir.'; end if;
  if p_veri is null then delete from public.ortak_istanbul_gorseller where ad = p_ad;
  else insert into public.ortak_istanbul_gorseller as g (ad, veri, kim) values (p_ad, p_veri, ben) on conflict (ad) do update set veri = excluded.veri, kim = excluded.kim, an = clock_timestamp(); end if;
  return public.ortak_istanbul_gorsel_liste();
end $$;

-- Açık davete görsel ve saat ekler; boş gelen alan değişmez. p_gorsel: resim adresinin gizli kodu (panel sunucusu üretir) · p_saat: ms, 0 saatsiz
create or replace function public.ortak_istanbul_davet_ek(p_gorsel text, p_yatay text, p_dikey text, p_saat bigint) returns boolean
  language plpgsql security definer set search_path = ''
as $$
declare d public.ortak_istanbul_davetler; t timestamptz := clock_timestamp(); s timestamptz;
begin
  if public.ortak_istanbul_ben() is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  select * into d from public.ortak_istanbul_davetler order by id desc limit 1 for update;
  if not found or d.iptal or d.kapanir <= t then return false; end if;
  if p_gorsel is not null then
    if p_gorsel !~ '^[A-Za-z0-9_-]{22}$' then raise exception 'Davetiye geçersiz.'; end if;
    insert into public.ortak_istanbul_davetiyeler (davet_id, ozet) values (d.id, public.ortak_istanbul_ozet(p_gorsel)) on conflict (davet_id) do update set ozet = excluded.ozet, yatay = null, dikey = null;
  end if;
  if p_yatay is not null or p_dikey is not null then
    if char_length(coalesce(p_yatay, '')) > 400000 or char_length(coalesce(p_dikey, '')) > 490000 or coalesce(p_yatay, '/9j/aa') !~ '^/9j/[A-Za-z0-9+/]+={0,2}$' or coalesce(p_dikey, '/9j/aa') !~ '^/9j/[A-Za-z0-9+/]+={0,2}$' then raise exception 'Davetiye geçersiz.'; end if;
    update public.ortak_istanbul_davetiyeler set yatay = coalesce(p_yatay, yatay), dikey = coalesce(p_dikey, dikey) where davet_id = d.id;
    if not found then raise exception 'Davetiye geçersiz.'; end if;
  end if;
  if p_saat is not null then
    if p_saat <> 0 then s := to_timestamp(p_saat / 1000.0); if s < t - interval '1 hour' or s > t + interval '18 hours' then raise exception 'Saat geçersiz.'; end if; end if;
    update public.ortak_istanbul_davetler set saat = s, surum = surum + 1, kapanir = case when bitti then kapanir else public.ortak_istanbul_davet_azami(acildi, s) end where id = d.id;
  end if;
  return true;
end $$;
-- Resim adresinden, oturumsuz: yalnız gizli kodunu bilen
create or replace function public.ortak_istanbul_izle_gorsel(p_gorsel text, p_dikey boolean) returns text
  language sql stable security definer set search_path = '' as $$
  select case when p_dikey then g.dikey else g.yatay end from public.ortak_istanbul_davetiyeler g join public.ortak_istanbul_davetler d on d.id = g.davet_id
   where p_gorsel ~ '^[A-Za-z0-9_-]{22}$' and g.ozet = public.ortak_istanbul_ozet(p_gorsel) and d.kapanir > clock_timestamp() - interval '12 hours' $$;

create or replace function public.ortak_istanbul_izle_bak(p_kod text, p_kimlik text default null) returns jsonb
  language plpgsql stable security definer set search_path = ''
as $$
declare d public.ortak_istanbul_davetler; i public.ortak_istanbul_izleyiciler;
begin
  if p_kod is null or p_kod !~ '^[A-Za-z0-9_-]{22}$' then return null; end if;
  select * into d from public.ortak_istanbul_davetler where ozet = public.ortak_istanbul_ozet(p_kod) and not iptal and kapanir > clock_timestamp();
  if not found then return null; end if;
  if p_kimlik ~ '^[A-Za-z0-9_-]{22}$' then select * into i from public.ortak_istanbul_izleyiciler where davet_id = d.id and kimlik = public.ortak_istanbul_ozet(p_kimlik); end if;
  return jsonb_build_object('surum', d.surum, 'yayin', d.yayin, 'kilit', d.kilit, 'bitti', d.bitti, 'kapanir', public.ortak_istanbul_ms(d.kapanir), 'saat', public.ortak_istanbul_ms(d.saat),
    'sayi', public.ortak_istanbul_davet_sayi(d.id), 'adlar', case when d.bitti then public.ortak_istanbul_davet_adlar(d.id) end,
    'ben', case when i.id is not null then jsonb_build_object('ad', i.ad, 'taraf', i.taraf) end, 'mesaj', public.ortak_istanbul_mesaj_eki(d.id, false), 'tahta', public.ortak_istanbul_tahta_eki(d.id));
end $$;

-- ============================ 7. İZLEYİCİ MESAJLARI (GOREV-5, bölüm 7j) ============================
-- Kurallar src/ortak/istanbul/izleyici.ts → mesajDenetle, mesaj, mesajlar ile aynı. Bir saatten eski mesaj durmaz; döküme girmez.
create table if not exists public.ortak_istanbul_mesajlar (
  id       bigint generated always as identity primary key,
  davet_id bigint      not null references public.ortak_istanbul_davetler(id),
  kimden   bigint      not null references public.ortak_istanbul_izleyiciler(id) on delete cascade,
  metin    text        not null check (char_length(metin) between 1 and 60),
  an       timestamptz not null default clock_timestamp()
);
create index if not exists ortak_istanbul_mesajlar_an on public.ortak_istanbul_mesajlar (davet_id, an);
alter table public.ortak_istanbul_mesajlar enable row level security;
revoke all on public.ortak_istanbul_mesajlar from public, anon, authenticated;
alter table public.ortak_istanbul_davetler add column if not exists mesaj_kapali boolean not null default false;
alter table public.ortak_istanbul_izleyiciler add column if not exists sus boolean not null default false;

-- Uygunsa null, değilse neden kodu
create or replace function public.ortak_istanbul_mesaj_nedeni(p text) returns text
  language plpgsql immutable set search_path = ''
as $$
declare n int := char_length(p); ham text[]; l text[]; bitisik text; tek text; her text[]; bas text[]; kelime text[];
begin
  if n < 1 then return 'bos'; end if;
  if n > 60 then return 'uzun'; end if;
  if p ~* '@|/|www|http|\.(com|net|org|tr|io|me|co|app|link|ly|gg|info|biz|xyz)([^A-Za-zÇĞİÖŞÜçğıöşü]|$)| nokta (com|net|org)' or char_length(regexp_replace(p, '\D', '', 'g')) > 7 then return 'baglanti'; end if;
  if p !~ '^[A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû0-9 .,!?:;''"’()+%–-]+$' or p !~ '[A-Za-zÇĞİÖŞÜçğıöşü0-9]' then return 'harf'; end if;
  ham := array_remove(regexp_split_to_array(lower(translate(p, 'IİŞĞÜÖÇÂÎÛ', 'ıişğüöçâîû')), '[^a-zçğıöşüâîû0-9]+'), '');
  select array_agg(public.ortak_istanbul_duz(k) order by s) filter (where k !~ '^sık(?!t[ıi]r)[^ieöü]*$'), string_agg(public.ortak_istanbul_duz(k), '' order by s), coalesce(string_agg(public.ortak_istanbul_duz(k), '' order by s) filter (where char_length(k) = 1), '')
    into l, bitisik, tek from unnest(ham) with ordinality as u(k, s);
  if char_length(tek) > 1 then l := l || tek; end if;
  select array_agg(public.ortak_istanbul_duz(k)) into her from unnest(string_to_array('orospu pezevenk serefsiz gotveren amcik kahpe kaltak surtuk hastir fuck nigger hitler porno vajina yavsak dangalak gerizekali embesil', ' ')) k;
  select array_agg(public.ortak_istanbul_duz(k)) into bas from unnest(string_to_array('siktir sikti sikis sikem sikey siker sikik sikec yarak gotun gotler ibne gavat bitch penis terorist fasist tasak godos gerzek salak aptal haysiyetsiz', ' ')) k;
  select array_agg(public.ortak_istanbul_duz(k)) into kelime from unnest(string_to_array('am amk aq amq mk sik got gotu oc pic bok sg pust dalyarak nazi pkk isid feto mal esek kopek ezik anani ananin avradini', ' ')) k;
  if exists (select 1 from unnest(l) k where k = any (kelime) or exists (select 1 from unnest(bas) r where starts_with(k, r)) or exists (select 1 from unnest(her) r where position(r in k) > 0))
     or exists (select 1 from unnest(array['gerizekali','orospu','pezevenk','serefsiz']) r where position(r in bitisik) > 0)
     or (char_length(tek) > 1 and exists (select 1 from unnest(bas) r where position(r in tek) > 0)) then return 'uygunsuz'; end if;
  return null;
end $$;

-- Son 15 saniyenin mesajları. p_oyuncu: yazanın numarası da gider (susturmak için)
create or replace function public.ortak_istanbul_mesaj_eki(p bigint, p_oyuncu boolean) returns jsonb
  language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('kapali', d.mesaj_kapali, 'l', case when d.mesaj_kapali then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object('no', q.id, 'ad', q.ad, 't', q.taraf, 'y', q.metin, 'yas', q.yas) || case when p_oyuncu then jsonb_build_object('n', q.kimden) else '{}'::jsonb end order by q.id)
    from (select m.id, m.metin, m.kimden, i.ad, i.taraf, greatest(0, floor(extract(epoch from clock_timestamp() - m.an) * 1000))::int as yas from public.ortak_istanbul_mesajlar m join public.ortak_istanbul_izleyiciler i on i.id = m.kimden
           where m.davet_id = p and not i.sus and m.an > clock_timestamp() - interval '15 seconds' order by m.id desc limit 20) q), '[]'::jsonb) end) from public.ortak_istanbul_davetler d where d.id = p $$;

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
  delete from public.ortak_istanbul_mesajlar where an < t - interval '1 hour';
  return jsonb_build_object('ok', true);
end $$;

-- p_n doluysa o izleyiciyi susturur ya da sesini açar; boşsa bütün mesajları kapatır ya da açar
create or replace function public.ortak_istanbul_davet_mesaj(p_n bigint, p_dur boolean) returns boolean
  language plpgsql security definer set search_path = ''
as $$
declare d public.ortak_istanbul_davetler;
begin
  if public.ortak_istanbul_ben() is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  select * into d from public.ortak_istanbul_davetler order by id desc limit 1;
  if not found or d.iptal or d.kapanir <= clock_timestamp() or p_dur is null then return false; end if;
  if p_n is null then update public.ortak_istanbul_davetler set mesaj_kapali = p_dur, surum = surum + 1 where id = d.id and mesaj_kapali <> p_dur; return true; end if;
  update public.ortak_istanbul_izleyiciler set sus = p_dur where id = p_n and davet_id = d.id;
  return found;
end $$;

-- ============================ 8. DART TAHTASININ GÖRÜNTÜSÜ (GOREV-5, bölüm 3) ============================
-- Davet başına tek kare, üstüne yazılır; set bitince ya da 2 dakika yeni kare gelmezse silinir. Kurallar izleyici.ts → tahtaYaz, tahtaAyar, tahta ile aynı.
create table if not exists public.ortak_istanbul_tahta (
  davet_id bigint      primary key references public.ortak_istanbul_davetler(id),
  no       bigint      not null,
  veri     text        check (veri is null or (octet_length(veri) <= 81920 and veri ~ '^(UklGR|/9j/)[A-Za-z0-9+/]{100,}={0,2}$')),   -- yalnız WebP ya da JPEG, en çok 60 KB
  oklar    jsonb       not null default '[]',
  an       timestamptz not null
);
create sequence if not exists public.ortak_istanbul_tahta_no;
alter table public.ortak_istanbul_tahta enable row level security;
revoke all on public.ortak_istanbul_tahta from public, anon, authenticated;
revoke all on sequence public.ortak_istanbul_tahta_no from public, anon, authenticated;
alter table public.ortak_istanbul_davetler add column if not exists tahta_kapali boolean not null default false;
-- Skor cevabındaki küçük ek (görüntü ayrı istekle alınır)
create or replace function public.ortak_istanbul_tahta_eki(p bigint) returns jsonb
  language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('no', t.no, 'resim', t.veri is not null, 'ok', t.oklar) from public.ortak_istanbul_tahta t join public.ortak_istanbul_davetler d on d.id = t.davet_id
   where d.id = p and not d.bitti and t.an > clock_timestamp() - interval '2 minutes' $$;
-- Yalnız iki taraf, onlardan da yalnız maçı ekrandan okuyan yazar (ortak maç yoksa daveti açan)
create or replace function public.ortak_istanbul_tahta_yaz(p_veri text, p_ok jsonb, p_sil boolean default false) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
declare ben text := lower(public.ortak_istanbul_ben()); d public.ortak_istanbul_davetler; e public.ortak_istanbul_tahta; m public.ortak_istanbul_canli; yoneten text; t timestamptz := clock_timestamp(); ok jsonb := coalesce(p_ok, '[]'::jsonb);
begin
  if ben is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  if jsonb_typeof(ok) <> 'array' or jsonb_array_length(ok) > 3 or exists (select 1 from jsonb_array_elements(ok) x(v) where jsonb_typeof(x.v) <> 'null' and (jsonb_typeof(x.v) <> 'string' or x.v #>> '{}' !~ '^(25|BULL|[DT]?([1-9]|1[0-9]|20))$'))
     or (p_veri is not null and (octet_length(p_veri) > 81920 or octet_length(p_veri) % 4 <> 0 or p_veri !~ '^(UklGR|/9j/)[A-Za-z0-9+/]{100,}={0,2}$' or (left(p_veri, 1) <> '/' and substring(decode(left(p_veri, 16), 'base64') from 9 for 4) <> 'WEBP'::bytea)))
    then raise exception 'Görüntü geçersiz.'; end if;
  select * into d from public.ortak_istanbul_davetler order by id desc limit 1;
  if not found or d.iptal or d.kapanir <= t or d.yayin is null or d.bitti then return jsonb_build_object('ok', false, 'neden', 'mac-yok'); end if;
  select * into m from public.ortak_istanbul_canli where baslangic = d.mac_baslangic order by id desc limit 1;
  yoneten := case when found then case when m.kip = 'ekran' then m.yazan end else d.acan end;
  if yoneten is distinct from ben then return jsonb_build_object('ok', false, 'neden', 'yetki'); end if;
  if d.tahta_kapali then p_veri := null; end if;                                        -- okların adı yine gider
  if p_sil or (p_veri is null and jsonb_array_length(ok) = 0) then delete from public.ortak_istanbul_tahta where davet_id = d.id; return jsonb_build_object('ok', true); end if;
  delete from public.ortak_istanbul_tahta where davet_id <> d.id or an <= t - interval '2 minutes';
  select * into e from public.ortak_istanbul_tahta where davet_id = d.id for update;
  if found and e.veri is not distinct from p_veri and e.oklar = ok then update public.ortak_istanbul_tahta set an = t where davet_id = d.id; return jsonb_build_object('ok', true); end if;
  if e.davet_id is not null and t - e.an < interval '0.8 seconds' then return jsonb_build_object('ok', false, 'neden', 'hizli'); end if;
  insert into public.ortak_istanbul_tahta as q (davet_id, no, veri, oklar, an) values (d.id, nextval('public.ortak_istanbul_tahta_no'), p_veri, ok, t)
    on conflict (davet_id) do update set no = excluded.no, veri = excluded.veri, oklar = excluded.oklar, an = excluded.an;
  return jsonb_build_object('ok', true);
end $$;
-- İki oyuncu da kapatıp açabilir
create or replace function public.ortak_istanbul_tahta_ayar(p_dur boolean) returns boolean
  language plpgsql security definer set search_path = ''
as $$
declare d public.ortak_istanbul_davetler;
begin
  if public.ortak_istanbul_ben() is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  select * into d from public.ortak_istanbul_davetler order by id desc limit 1;
  if not found or d.iptal or d.kapanir <= clock_timestamp() or p_dur is null then return false; end if;
  update public.ortak_istanbul_davetler set tahta_kapali = p_dur where id = d.id;
  if p_dur then
    delete from public.ortak_istanbul_tahta where davet_id = d.id and jsonb_array_length(oklar) = 0;
    update public.ortak_istanbul_tahta set veri = null, no = nextval('public.ortak_istanbul_tahta_no') where davet_id = d.id and veri is not null;
  end if;
  return true;
end $$;
-- Görüntünün kendisi, oturumsuz: yalnız geçerli izleme kodu olan
create or replace function public.ortak_istanbul_izle_tahta(p_kod text) returns jsonb
  language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('no', t.no, 'veri', t.veri) from public.ortak_istanbul_tahta t join public.ortak_istanbul_davetler d on d.id = t.davet_id
   where p_kod ~ '^[A-Za-z0-9_-]{22}$' and d.ozet = public.ortak_istanbul_ozet(p_kod) and not d.iptal and d.kapanir > clock_timestamp() and not d.bitti and not d.tahta_kapali
     and t.veri is not null and t.an > clock_timestamp() - interval '2 minutes' $$;

-- ============================ 5. KİM İZLİYOR (GOREV-5, bölüm 2) ============================
-- Yalnız davet, gizli kimliğin özeti ve saatler; IP, cihaz, konum yok. Kurallar src/ortak/istanbul/izleyici.ts → nabiz, izleyen ile aynı.
create table if not exists public.ortak_istanbul_izleme (
  davet_id bigint      not null references public.ortak_istanbul_davetler(id),
  kimlik   text        not null,
  geldi    timestamptz not null default clock_timestamp(),
  donus    timestamptz,                                               -- en az 60 saniye aradan sonra dönüş
  son      timestamptz not null default clock_timestamp(),
  cikti    timestamptz,
  gidis    int         not null default 0,
  primary key (davet_id, kimlik)
);
alter table public.ortak_istanbul_izleme enable row level security;
revoke all on public.ortak_istanbul_izleme from public, anon, authenticated;
alter table public.ortak_istanbul_davetler add column if not exists en_cok int not null default 0, add column if not exists bitis timestamptz;

create or replace function public.ortak_istanbul_izleyen(p bigint) returns jsonb
  language sql stable security definer set search_path = '' as $$
  with d as (select * from public.ortak_istanbul_davetler where id = p), t as (select clock_timestamp() as t),
       z as (select m.*, m.cikti is null and t.t - m.son < interval '25 seconds' as burada from public.ortak_istanbul_izleme m, t where m.davet_id = p),
       k as (select i.id, i.ad, i.taraf, i.sus, z.geldi, z.donus, z.son, z.cikti, z.burada from public.ortak_istanbul_izleyiciler i join z on z.kimlik = i.kimlik where i.davet_id = p)
  select jsonb_build_object('simdi', public.ortak_istanbul_ms((select t from t)), 'toplam', (select count(*) from z), 'enCok', (select en_cok from d),
    'bakan', (select count(*) from z where z.burada and not exists (select 1 from public.ortak_istanbul_izleyiciler i where i.davet_id = p and i.kimlik = z.kimlik)),
    'kisiler', coalesce((select jsonb_agg(jsonb_build_object('n', k.id, 'ad', k.ad, 'taraf', k.taraf, 'geldi', public.ortak_istanbul_ms(k.geldi), 'donus', public.ortak_istanbul_ms(k.donus),
        'son', public.ortak_istanbul_ms(coalesce(k.cikti, k.son)), 'burada', k.burada, 'acik', k.cikti is not null, 'sus', k.sus) order by k.id) from k), '[]'::jsonb),
    'kaldi', (select case when d.bitis is null then null else coalesce((select jsonb_agg(k.ad order by k.id) from k
        where k.geldi <= d.bitis and coalesce(k.donus, k.geldi) <= d.bitis and coalesce(k.cikti, k.son + interval '25 seconds') >= d.bitis), '[]'::jsonb) end from d)) $$;

-- Sayfa sunucusu biriktirip bildirir (oturumsuz, yalnız davet kodunu bilen): kimler hâlâ izliyor, kimler sayfayı kapattı.
-- İzleyici başına 9 saniyeden sık yazılmaz; davet satırı ancak kalabalık rekoru artınca değişir, canlı skor beklemez.
create or replace function public.ortak_istanbul_izle_nabiz(p_kod text, p_gelen text[], p_cikan text[]) returns boolean
  language plpgsql security definer set search_path = ''
as $$
declare d_id bigint; k text; n int; t timestamptz := clock_timestamp();
begin
  if p_kod is null or p_kod !~ '^[A-Za-z0-9_-]{22}$' then return false; end if;
  select id into d_id from public.ortak_istanbul_davetler where ozet = public.ortak_istanbul_ozet(p_kod) and not iptal and kapanir > t;
  if not found then return false; end if;
  select count(*) into n from public.ortak_istanbul_izleme where davet_id = d_id;
  for k in select distinct public.ortak_istanbul_ozet(x) from unnest(p_gelen[1:100]) x where x ~ '^[A-Za-z0-9_-]{22}$' order by 1 loop
    update public.ortak_istanbul_izleme set donus = case when t - coalesce(cikti, son) >= interval '60 seconds' then t else donus end, cikti = null, son = t
      where davet_id = d_id and kimlik = k and (cikti is not null or t - son >= interval '9 seconds');
    if not found and n < 200 then
      insert into public.ortak_istanbul_izleme (davet_id, kimlik, geldi, son) values (d_id, k, t, t) on conflict do nothing;
      if found then n := n + 1; end if;
    end if;
  end loop;
  for k in select distinct public.ortak_istanbul_ozet(x) from unnest(p_cikan[1:100]) x where x ~ '^[A-Za-z0-9_-]{22}$' order by 1 loop
    update public.ortak_istanbul_izleme set cikti = t, gidis = gidis + 1 where davet_id = d_id and kimlik = k and cikti is null and gidis < 40;
  end loop;
  select count(*) into n from public.ortak_istanbul_izleme where davet_id = d_id and cikti is null and t - son < interval '25 seconds';
  update public.ortak_istanbul_davetler set en_cok = n where id = d_id and en_cok < n;
  delete from public.ortak_istanbul_tahta where davet_id = d_id and an <= t - interval '2 minutes';   -- izleyici varken eski kare durmaz
  return true;
end $$;

-- İzleyici kayıtları ve davetiye, davet kapandıktan 12 saat sonra silinir: maçtan sonra 24 saati geçmez (dökümdeki taraftar adları ayrıdır). Panel açıkken dakikada bir çağrılır.
create or replace function public.ortak_istanbul_izleme_temizle() returns void
  language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.ortak_istanbul_mesajlar where an < clock_timestamp() - interval '1 hour';
  delete from public.ortak_istanbul_tahta t using public.ortak_istanbul_davetler d where d.id = t.davet_id and (d.bitti or d.iptal or d.kapanir <= clock_timestamp() or t.an <= clock_timestamp() - interval '2 minutes');
  delete from public.ortak_istanbul_izleme where davet_id in (select id from public.ortak_istanbul_davetler where kapanir < clock_timestamp() - interval '12 hours');
  delete from public.ortak_istanbul_izleyiciler where davet_id in (select id from public.ortak_istanbul_davetler where kapanir < clock_timestamp() - interval '12 hours');
  delete from public.ortak_istanbul_davetiyeler where davet_id in (select id from public.ortak_istanbul_davetler where kapanir < clock_timestamp() - interval '12 hours');
end $$;
-- Panel hiç açılmazsa da silinsin: zamanlayıcı eklentisi kuruluysa saatte bir (kurulu değilse yukarıdaki yeter)
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    execute $c$ select cron.schedule('ortak-istanbul-izleme-temizle', '17 * * * *', 'select public.ortak_istanbul_izleme_temizle()') $c$;
  end if;
exception when others then raise notice 'Zamanlayıcı kurulamadı: %', sqlerrm;
end $$;

-- ============================ 4. CANLI YAYIN: setin ne için oynandığı, çizgili semtler, sıra çevirme ============================
create or replace function public.ortak_istanbul_davet_yay(p_yayin jsonb default null) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
declare d public.ortak_istanbul_davetler; y jsonb; x jsonb; b bigint; sira int; son int := 0; oyun int := 0; skor int[] := array[0, 0]; bitti_ boolean;
begin
  if public.ortak_istanbul_ben() is null then raise exception 'Bu işlem yalnız iki tarafa açık.'; end if;
  if p_yayin is null or jsonb_typeof(p_yayin) = 'null' then                         -- yalnız soran satırı kilitlemez
    perform public.ortak_istanbul_izleme_temizle();
    select * into d from public.ortak_istanbul_davetler order by id desc limit 1;
  else select * into d from public.ortak_istanbul_davetler order by id desc limit 1 for update; end if;
  if not found or d.iptal or d.kapanir <= clock_timestamp() then return jsonb_build_object('acik', false); end if;
  if p_yayin is not null and jsonb_typeof(p_yayin) <> 'null' then
    if jsonb_typeof(p_yayin) <> 'object' or octet_length(p_yayin::text) > 20000 or p_yayin->>'s' is distinct from '1'
       or coalesce(p_yayin->>'b', '') !~ '^\d{13}$' or coalesce(p_yayin->>'z', '') !~ '^\d{13}$' or coalesce(p_yayin->>'ba', '') !~ '^[12]$'
       or p_yayin->>'p' is distinct from '501' or coalesce(p_yayin->>'sahip', '') !~ '^[fvc.]+$' or char_length(p_yayin->>'sahip') > 1000
       or jsonb_typeof(p_yayin->'ad') is distinct from 'array' or jsonb_array_length(p_yayin->'ad') <> 2
       or not (lower(p_yayin->'ad'->>0) in ('ferhat','volkan') and lower(p_yayin->'ad'->>1) in ('ferhat','volkan') and lower(p_yayin->'ad'->>0) <> lower(p_yayin->'ad'->>1))
       or jsonb_typeof(p_yayin->'e') is distinct from 'array' or jsonb_array_length(p_yayin->'e') > 900
       or (p_yayin ? 'd' and (jsonb_typeof(p_yayin->'d') <> 'array' or jsonb_array_length(p_yayin->'d') <> 2 or coalesce(p_yayin->'d'->>0, '') !~ '^[a-z0-9-]{1,60}$' or coalesce(p_yayin->'d'->>1, '') !~ '^[a-z0-9-]{1,60}$'))
       or (p_yayin ? 'y' and coalesce(p_yayin->>'y', '') !~ '^[a-z0-9-]{1,60}$')
       or (p_yayin ? 'l' and (jsonb_typeof(p_yayin->'l') <> 'array' or jsonb_array_length(p_yayin->'l') > 5 or exists (select 1 from jsonb_array_elements(p_yayin->'l') q(v)
             where jsonb_typeof(q.v) <> 'array' or jsonb_array_length(q.v) <> 3 or coalesce(q.v->>0, '') !~ '^[0-4]$' or coalesce(q.v->>1, '') !~ '^[a-z0-9-]{1,60}$' or (jsonb_typeof(q.v->2) <> 'null' and q.v->>2 !~ '^[a-z0-9-]{1,60}$'))))
       or (p_yayin ? 'ev' and coalesce(p_yayin->>'ev', '') !~ '^[a-z0-9-]{1,60}$') then raise exception 'Yayın geçersiz.'; end if;
    y := jsonb_strip_nulls(jsonb_build_object('s', 1, 'b', p_yayin->'b', 'z', p_yayin->'z', 'ad', p_yayin->'ad', 'ba', p_yayin->'ba', 'p', 501,
           'sahip', p_yayin->'sahip', 'd', p_yayin->'d', 'ev', p_yayin->'ev', 'y', p_yayin->'y')) || case when p_yayin ? 'l' then jsonb_build_object('l', p_yayin->'l') else '{}'::jsonb end;
    b := (p_yayin->>'b')::bigint; sira := (p_yayin->>'ba')::int;
    for x in select e.v from jsonb_array_elements(p_yayin->'e') with ordinality as e(v, n) order by e.n loop
      if jsonb_typeof(x) = 'number' then
        if x::text !~ '^(-[1-3]|\d{1,3})$' or (x::text)::int > 180 then raise exception 'Yayın geçersiz.'; end if;
        if (x::text)::int >= 0 then son := sira; sira := 3 - sira;
        else                                                          -- oyunu bitiren ok: oyunu son atan kazandı
          if son = 0 then raise exception 'Yayın geçersiz.'; end if;
          skor[son] := skor[son] + 1; oyun := oyun + 1; son := 0;
          sira := case when oyun % 2 = 0 then (p_yayin->>'ba')::int else 3 - (p_yayin->>'ba')::int end;
        end if;
      elsif x = '{"t":"sira"}'::jsonb then sira := 3 - sira;
      elsif x in ('{"t":"x","x":"d"}'::jsonb, '{"t":"x","x":"t"}'::jsonb) then null;
      elsif jsonb_typeof(x) = 'object' then
        if coalesce(x->>'o', '') !~ '^[0-8]$' or not coalesce(x->>'t' = 'kira' and x - array['o','t'] = '{}'::jsonb
             or (x->>'t' = 'duello' and x->>'a' ~ '^[a-z0-9-]{1,60}$' and x->>'b' ~ '^[a-z0-9-]{1,60}$' and x - array['o','t','a','b'] = '{}'::jsonb), false) then raise exception 'Yayın geçersiz.'; end if;
      else raise exception 'Yayın geçersiz.'; end if;
    end loop;
    y := y || jsonb_build_object('e', p_yayin->'e');
    if d.mac_baslangic is null then d.mac_baslangic := b; end if;
    if d.mac_baslangic <> b then return jsonb_build_object('acik', false); end if;   -- davet başka maçın
    bitti_ := greatest(skor[1], skor[2]) >= 5;
    if oyun > 0 then d.kilit := true; end if;                                        -- kilit geri açılmaz
    if bitti_ and not d.bitti then d.kapanir := least(public.ortak_istanbul_davet_azami(d.acildi, d.saat), clock_timestamp() + interval '2 hours');
    elsif not bitti_ and d.bitti then d.kapanir := public.ortak_istanbul_davet_azami(d.acildi, d.saat); end if;
    update public.ortak_istanbul_davetler set mac_baslangic = d.mac_baslangic, kilit = d.kilit, bitis = case when not bitti_ then null when bitti then bitis else clock_timestamp() end, bitti = bitti_, kapanir = d.kapanir, yayin = y,
           surum = surum + case when yayin is distinct from y then 1 else 0 end where id = d.id;
    if bitti_ then delete from public.ortak_istanbul_tahta where davet_id = d.id; end if;
  end if;
  return jsonb_build_object('acik', true, 'sayi', public.ortak_istanbul_davet_sayi(d.id), 'adlar', public.ortak_istanbul_davet_adlar(d.id),
                            'kilit', d.kilit, 'kapanir', public.ortak_istanbul_ms(d.kapanir), 'b', d.mac_baslangic, 'izleyen', public.ortak_istanbul_izleyen(d.id), 'mesaj', public.ortak_istanbul_mesaj_eki(d.id, true),
                            'tahta', jsonb_build_object('kapali', d.tahta_kapali, 'var', public.ortak_istanbul_tahta_eki(d.id) is not null, 'resim', coalesce((public.ortak_istanbul_tahta_eki(d.id)->>'resim')::boolean, false)));
end $$;

-- ============================ 9. İŞLEV İZİNLERİ ============================
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as ad from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname like 'ortak\_istanbul\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.ad);
  end loop;
end $$;
grant execute on function public.ortak_istanbul_ben(), public.ortak_istanbul_davet_ac(text), public.ortak_istanbul_davet_iptal(),
  public.ortak_istanbul_davet_yay(jsonb), public.ortak_istanbul_davet_ek(text, text, text, bigint), public.ortak_istanbul_davet_mesaj(bigint, boolean), public.ortak_istanbul_tahta_yaz(text, jsonb, boolean), public.ortak_istanbul_tahta_ayar(boolean), public.ortak_istanbul_gorsel_liste(), public.ortak_istanbul_gorsel_oku(text),
  public.ortak_istanbul_gorsel_yaz(text, text), public.ortak_istanbul_hava_yaz(jsonb), public.ortak_istanbul_canli_ac(int, text, int),
  public.ortak_istanbul_canli_bak(int, boolean), public.ortak_istanbul_canli_yaz(bigint, int, text, jsonb) to authenticated;
grant execute on function public.ortak_istanbul_izle_bak(text, text), public.ortak_istanbul_izle_sec(text, text, text, text), public.ortak_istanbul_izle_nabiz(text, text[], text[]),
  public.ortak_istanbul_izle_gorsel(text, boolean), public.ortak_istanbul_izle_mesaj(text, text, text), public.ortak_istanbul_izle_tahta(text) to anon, authenticated;

commit;
