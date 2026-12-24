-- İstanbul oyunu · ikinci yayın. GERÇEK VERİTABANINDA ÇALIŞTIRILMADI; yerelde sınandı: node inceleme/sql-dene.mjs
-- Önce yayin/istanbul.sql çalışmış olmalı. İkinci kez çalıştırmak zarar vermez; hiçbir kayıt silinmez.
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
-- duz: rakip attıktan sonra düzeltilen tur (öbür ekran tek dokunuşla geri alır) · itiraz: düelloya kim itiraz etti
alter table public.ortak_istanbul_canli add column if not exists duz jsonb;
alter table public.ortak_istanbul_canli add column if not exists itiraz jsonb;
-- Panelin canlı maçı en son sorduğu an: hiç sormadıysa o taraf eski panel kullanıyor olabilir
create table if not exists public.ortak_istanbul_panel (kim text primary key check (kim in ('ferhat','volkan')), an bigint not null);
alter table public.ortak_istanbul_panel enable row level security;
revoke all on public.ortak_istanbul_panel from public, anon, authenticated;
create or replace function public.ortak_istanbul_panel_gorundu(p_kim text, p_an bigint) returns void language sql volatile set search_path = ''
as $$ insert into public.ortak_istanbul_panel as p (kim, an) values (p_kim, p_an) on conflict (kim) do update set an = excluded.an where excluded.an - p.an >= 60000 $$;
create or replace function public.ortak_istanbul_paneller() returns jsonb language sql volatile set search_path = ''
as $$ select '{"ferhat":0,"volkan":0}'::jsonb || coalesce(jsonb_object_agg(p.kim, p.an), '{}'::jsonb) from public.ortak_istanbul_panel p $$;

-- ============================ 2. ORTAK CANLI MAÇ (src/ortak/istanbul/canli.ts ile aynı) ============================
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
                     'okuma', m.okuma, 'e', m.e, 'g', m.g, 'bek', m.bek, 'durum', m.durum, 'gorulme', m.gorulme, 'gordu', m.gordu, 'kapanis', m.kapanis, 'duz', m.duz, 'itiraz', m.itiraz) end,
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
        neden text; izin boolean; yeni jsonb; y jsonb; p int; i int; f jsonb; fark int; en int;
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
  elsif t in ('atis','bitti','geri','duzelt','oner','itiraz','duzelt-geri') and m.durum = 'kaydediliyor' then neden := 'kapali';
  elsif t in ('atis','bitti','geri','duzelt','oner','itiraz','duzelt-geri') and p_n is distinct from jsonb_array_length(m.e) then neden := 'geride';
  elsif t = 'atis' then
    if kz > 0 or bo > 0 then neden := 'geride';
    elsif coalesce(kim_yazar, case sira when 1 then 'ferhat' else 'volkan' end) <> ben then neden := 'sira-degil';
    elsif not public.ortak_istanbul_tur_puani(p) then neden := 'puan';
    elsif jsonb_array_length(m.e) >= 900 then neden := 'gecersiz';
    else yeni := m.e || to_jsonb(p); if m.duz->>'kim' <> (case sira when 1 then 'ferhat' else 'volkan' end) then m.duz := null; end if; end if;
  elsif t = 'bitti' then
    en := case when jsonb_typeof(p_o->'ok') = 'number' and p_o->>'ok' ~ '^[1-3]$' then (p_o->>'ok')::int end;
    if bo = 0 then neden := 'geride';
    elsif coalesce(kim_yazar, case bo when 1 then 'ferhat' else 'volkan' end) <> ben then neden := 'sira-degil';
    elsif en is null or en < be then neden := 'ok';
    else m.son_bitis := an; yeni := m.e || to_jsonb(-en); end if;
  elsif t = 'geri' then
    if son_tur < 0 then neden := 'gecersiz'; elsif not hepsi and son_tur <> ben_son then neden := 'yetki';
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
  elsif t = 'itiraz' then                                        -- ilk ok atılana kadar; atıldıysa onaylanmıştır
    f := m.e->-1;
    if jsonb_typeof(f) is distinct from 'object' or f->>'t' <> 'duello' or (f->>'o')::int <> oyun or tur > 0 or kz > 0 then neden := 'geride';
    else m.e := m.e - (jsonb_array_length(m.e) - 1); m.itiraz := jsonb_build_object('o', oyun, 'kim', case when hepsi and p_o->>'kim' in ('ferhat','volkan') then p_o->>'kim' else ben end); end if;
  elsif t = 'duzelt-geri' then
    if m.duz is null then neden := 'geride'; elsif m.duz->>'kim' = ben and not hepsi then neden := 'yetki';
    else
      yeni := case when jsonb_array_length(m.e) = (m.duz->>'n')::int then m.duz->'once' else public.ortak_istanbul_canli_duzelt(m.baslayan, m.e, (m.duz->>'i')::int, (m.duz->>'eski')::int) end;
      if yeni is null then neden := 'gecersiz'; else m.duz := null; end if;
    end if;
  elsif t = 'oner' then
    f := p_o->'f'; fark := abs((d->>'s1')::int - (d->>'s2')::int);
    if jsonb_typeof(f) is distinct from 'object' or coalesce(f->>'o', '') !~ '^[0-8]$' or coalesce(f->>'t', '') not in ('kira','duello') then neden := 'gecersiz';
    elsif f->>'t' = 'duello' and (coalesce(f->>'a', '') !~ '^[a-z0-9-]{1,60}$' or coalesce(f->>'b', '') !~ '^[a-z0-9-]{1,60}$' or f->>'a' = f->>'b') then neden := 'gecersiz';
    elsif m.bek is not null then neden := 'beklemede';
    elsif kz > 0 or bo > 0 or tur > 0 or oyun < 1 or (f->>'o')::int <> oyun or jsonb_array_length(m.g) >= 3 or m.g @> jsonb_build_array(jsonb_build_object('o', oyun)) then neden := 'geride';
    elsif (f->>'t' = 'duello' and (fark <> 0 or (d->>'s1')::int not in (3, 4)))
       or (f->>'t' = 'kira' and (fark < 2 or m.g @> jsonb_build_array(jsonb_build_object('o', oyun - 1)) or (select count(*) from jsonb_array_elements(m.g) q(v) where q.v->>'t' = 'kira') >= 2)) then neden := 'gecersiz';
    else
      f := case f->>'t' when 'kira' then jsonb_build_object('o', oyun, 't', 'kira') else jsonb_build_object('o', oyun, 't', 'duello', 'a', f->>'a', 'b', f->>'b') end;
      m.g := m.g || jsonb_build_array(jsonb_build_object('o', oyun, 't', f->>'t')); m.itiraz := null; m.e := m.e || jsonb_build_array(f);   -- sorulmaz: itiraz edilmezse geçerlidir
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
    if m.itiraz is not null and m.itiraz->>'o' is distinct from y->>'oyun' then m.itiraz := null; end if;
    if m.duz->>'n' = '-1' then m.duz := m.duz || jsonb_build_object('n', jsonb_array_length(m.e)); end if;
  end if;
  m.k := m.k || to_jsonb(p_k); if jsonb_array_length(m.k) > 16 then m.k := m.k - 0; end if;
  m.surum := m.surum + 1; m.guncel := an;
  update public.ortak_istanbul_canli set surum = m.surum, son_bitis = m.son_bitis, kip = m.kip, yazan = m.yazan, okuma = m.okuma, e = m.e, g = m.g, bek = m.bek, durum = m.durum, gordu = m.gordu, kapanis = m.kapanis, duz = m.duz, itiraz = m.itiraz,
         k = m.k, izin_c = m.izin_c, izin_an = m.izin_an, guncel = m.guncel where id = m.id;
  return public.ortak_istanbul_canli_cevap(m) || '{"ok":true}' || case when izin is null then '{}'::jsonb else jsonb_build_object('izin', izin) end;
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
  public.ortak_istanbul_davet_yay(jsonb), public.ortak_istanbul_hava_yaz(jsonb), public.ortak_istanbul_canli_ac(int, text, int),
  public.ortak_istanbul_canli_bak(int, boolean), public.ortak_istanbul_canli_yaz(bigint, int, text, jsonb) to authenticated;
grant execute on function public.ortak_istanbul_izle_bak(text, text), public.ortak_istanbul_izle_sec(text, text, text, text) to anon, authenticated;

commit;
