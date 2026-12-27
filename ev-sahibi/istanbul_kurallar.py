"""İstanbul oyunu · KURALLARIN Python karşılığı (kaynak: src/ortak/istanbul/kurallar.ts; davranış birebir aynıdır).

Panel sunucuları yeni bir hamleyi yazmadan önce bununla doğrular. İkisi de testler/istanbul-vektorler.json ile sınanır
(testler/istanbul_vektor_testi.py): kurallar.ts değişirse bu dosya da değişir ve vektörler yeniden üretilir.

Python 3.9 ve üstü, yalnız standart kütüphane. oranlar.json ve semtler.json bu dosyanın yanından okunur (panelde
"istanbul_veri/" klasöründen, bu depoda src/ortak/istanbul/ klasöründen).
"""
import calendar
import functools
import json
import math
import os
import re
import time

TARAFLAR = ("ferhat", "volkan")
SERI_HEDEF = 5
ILK_OYUN_PAYI = 120_000_000          # mikrosaniye
DOKUM_PAYI = 43_200_000_000
GUN = 86_400_000_000
IST = 10_800_000_000                 # İstanbul: UTC+3
SEHIR_OLAY_TURLERI = ("hava", "trafik", "kopru", "bogaz", "tanker", "mac-gunu", "konser", "festival", "elektrik", "su",
                      "sira-disi")

RED_METNI = {
    "mac-yok": "Bu maç oyunda sayılmıyor.",
    "mac-silinmis": "Bu maç silinmiş, ödülü yok.",
    "kazanan-degil": "Bu ödül senin değil.",
    "odul-alinmis": "Bu ödül zaten alınmış.",
    "semt-yok": "Böyle bir semt yok.",
    "semt-dolu": "Bu semtin sahibi var.",
    "otel-kalmadi": "Bu semtte o kadar boş bina yok.",
    "uzak": "Bu semt senin yerlerine komşu değil.",
    "para-yetmiyor": "Kasandaki akçe buna yetmiyor.",
    "ev-yok": "Önce iki ev de işaretlenmeli.",
    "ev-kilitli": "İlk set oynandı; evler artık değişmez.",
    "ev-ayni": "İki ev aynı semtte olamaz.",
    "ev-semti": "Ev semtinin binaları yalnız sahibinindir.",
    "ev-alim-var": "Satın almalar başladı; ev artık değişmez.",
    "alim-yok": "Geri alınacak bir satın alma yok.",
    "gec": "Geri alma süresi geçti.",
    "seri-bitmedi": "Bu seri henüz bitmedi.",
    "simge-alinmis": "Bu serinin yapısı zaten seçilmiş ya da yapı sahipli.",
    "simge-yok": "Böyle bir yapı yok.",
    "mac-basladi": "Set sürüyor; satın alma set bitince açılır.",
    "senin-degil": "Bunu yalnız sahibi değiştirebilir.",
    "eski-var": "Bu numarayla bir eski maç zaten yazılmış.",
    "eski-yok": "Böyle bir eski maç kaydı yok.",
    "eski-tur": "Bu hamle artık kullanılmıyor.",
    "kapali": "Şans kartını kimse seçemez; maçın dökümünden çekilir.",
    "gecersiz": "İstek geçersiz.",
    "dokum-bozuk": "Maçın dökümü okunamadı.",
    "dokum-gec": "Bu maç zaten kaydedilmiş; dökümü sonradan eklenemez.",
    "leg-dolu": "Bu leg’de zaten bir düello var.",
    "teklif-dolu": "Bu sette iki teklif hakkın da kullanıldı.",
    "rakibin-degil": "Bu semtte rakibinin binası yok.",
    "karsilik-yok": "Kaybedersen verecek uygun bir binan ya da akçen yok.",
}

_SIRA = {"ilk-oyun": 0, "mac-birakildi": 0, "dokum": 0, "duello": 1, "duello-geri": 1, "duello-red": 1, "semt": 3, "otel": 3, "simge": 3, "kart": 3,
         "big-fish": 3, "ev-sec": 3, "al": 3, "al-geri": 3, "eski-sonuc": 1, "eski-sonuc-sil": 1, "eski-odendi": 1}
ESKI_TURLER = ("semt", "otel", "duello", "duello-geri", "duello-red")   # 3. sürümden önceki kayıtlar okunur, işlemez
_KIMLIK = re.compile(r"[A-Za-z0-9_-]{1,64}", re.ASCII)
_ZAMAN = re.compile(r"(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)(?::(\d\d)(?:\.(\d{1,9}))?)?(Z|[+-]\d\d:?\d\d)?", re.ASCII)
_YER = os.path.dirname(os.path.abspath(__file__))
_VERI_YERLERI = (_YER, os.path.join(_YER, "istanbul_veri"), os.path.join(_YER, "..", "src", "ortak", "istanbul"))


@functools.lru_cache(maxsize=None)
def _oku(ad):
    for k in _VERI_YERLERI:
        yol = os.path.join(k, ad)
        if os.path.isfile(yol):
            with open(yol, encoding="utf-8") as f:
                return json.load(f)
    raise FileNotFoundError(ad)


def oranlar():
    return _oku("oranlar.json")


def semtler_listesi():
    return _oku("semtler.json")["semtler"]


def simge_listesi():
    return _oku("semtler.json")["simgeler"]


def komsular():
    return _oku("komsular.json")["komsu"]


def rakip(t):
    return "volkan" if t == "ferhat" else "ferhat"


def an(z):
    """ISO zaman → mikrosaniye (tarayıcıdakiyle birebir aynı); okunamazsa NaN."""
    m = _ZAMAN.fullmatch(z) if isinstance(z, str) else None
    if not m:
        return math.nan
    y, ay, gun, sa, dk = (int(m.group(i)) for i in range(1, 6))
    sn = int(m.group(6) or 0)
    kes = int(((m.group(7) or "") + "000000")[:6])
    fark = 0
    bolge = m.group(8)
    if bolge and bolge != "Z":
        s = bolge.replace(":", "")
        fark = (int(s[1:3]) * 60 + int(s[3:5])) * (-1 if s[0] == "-" else 1)
    y, ay = y + (ay - 1) // 12, (ay - 1) % 12 + 1
    if y < 1:
        return math.nan
    return (calendar.timegm((y, ay, gun, sa, dk, sn)) - fark * 60) * 1_000_000 + kes


def taraf(ad, o=None):
    o = o or oranlar()
    a = str(ad or "").strip().lower()
    for t in TARAFLAR:
        if o["oyuncular"][t].lower() == a:
            return t
    return None


def otel_sayisi(s, o):
    return o["grupOtel"][str(s["grup"])]


def otel_kirasi(s, o):
    return o["grupKira"][str(s["grup"])]


def apartman_kirasi(s, o, zaman=None):
    """Apartmanın günlük kirası: semtin gerçek konut kirasından; başlangıçtan önceki geceler otelle aynı."""
    a = o["apartmanKira"]
    if s.get("kira") is None or (zaman is not None and zaman < an(a["baslangic"])):
        return otel_kirasi(s, o)
    return max(1, (2 * s["kira"] + a["bolen"]) // (2 * a["bolen"]))


def otel_payi(s, t, n, o):
    """Tarafın n binasından kaçı otel: oteller iki uçtadır, Ferhat baştan, Volkan sondan alır."""
    top = otel_sayisi(s, o)
    h = min(top if s.get("otel") is None else s["otel"], top)
    bas = (h + 1) // 2
    yakin, uzak = (bas, h - bas) if t == "ferhat" else (h - bas, bas)
    return min(n, yakin) + max(0, n - (top - uzak))


def bina_kirasi(s, t, n, o, zaman=None):
    h = otel_payi(s, t, n, o)
    return h * otel_kirasi(s, o) + (n - h) * apartman_kirasi(s, o, zaman)


# ------------------------------------------------------------ maç dökümü (src/ortak/istanbul/dokum.ts karşılığı)
_TEK = list(range(1, 21)) + [25]
_CIFT = {n * 2 for n in _TEK}
_OK = {0} | set(_TEK) | _CIFT | {n * 3 for n in range(1, 21)}
_IKI = {a + b for a in _OK for b in _OK}
TUR_PUANLARI = {a + b for a in _IKI for b in _OK}
_ZAR = list(range(1, 21))


def _uclu(l):
    return {a + b + c for a in l for b in l for c in l}


UC_DOUBLE, UC_TRIPLE = _uclu(sorted(_CIFT)), _uclu([n * 3 for n in _ZAR])
_SEMT = re.compile(r"[a-z0-9-]{1,60}", re.ASCII)


def en_az_ok(p):
    """Bu puanı çiftle bitirmek için gereken en az ok (0: üç okla bitmez)."""
    if p in _CIFT:
        return 1
    if any(p > c and p - c in _OK for c in _CIFT):
        return 2
    return 3 if any(p > c and p - c in _IKI for c in _CIFT) else 0


def _tam(v, az, cok):
    if isinstance(v, bool) or not isinstance(v, (int, float)) or v != v or v in (math.inf, -math.inf) or v != int(v):
        return False
    return az <= v <= cok


def mac_basi_ac(m):
    """Maç başı anlaşmasının biçimi; bozuksa None."""
    if not isinstance(m, dict):
        return None
    y = {}

    def semt(v):
        return isinstance(v, str) and _SEMT.fullmatch(v)
    if "y" in m:
        if not semt(m["y"]):
            return None
        y["y"] = m["y"]
    if "i" in m:
        if not _tam(m["i"], 1, 1):
            return None
        y["i"] = 1
    if "t" in m:
        if not isinstance(m["t"], list) or len(m["t"]) > 8:
            return None
        y["t"] = []
        for t in m["t"]:
            if not isinstance(t, dict) or t.get("k") not in TARAFLAR or not _tam(t.get("o"), 0, 4) or not semt(t.get("a")) \
                    or "b" not in t or (t["b"] is not None and not semt(t["b"])) or ("r" in t and not _tam(t["r"], 1, 2)):
                return None
            y["t"].append(dict({"k": t["k"], "o": int(t["o"]), "a": t["a"], "b": t["b"]}, **({"r": int(t["r"])} if "r" in t else {})))
    return y


def dokum_ac(d):
    """Dökümü denetleyip açar; tutarsızsa None."""
    if not isinstance(d, dict) or d.get("s") != 1 or isinstance(d.get("s"), bool) or not _tam(d.get("p"), 101, 1001):
        return None
    ham = d.get("l")
    if not isinstance(ham, list) or not 1 <= len(ham) <= 9:
        return None
    oyunlar, cevir = [], set()
    if "d" in d:
        if not isinstance(d["d"], list) or len(d["d"]) > 60:
            return None
        for c in d["d"]:
            if not isinstance(c, list) or len(c) != 2 or not _tam(c[0], 0, len(ham) - 1) or not _tam(c[1], 0, 200) or (c[0], c[1]) in cevir:
                return None
            cevir.add((c[0], c[1]))
    for no, l in enumerate(ham):
        if not isinstance(l, list) or not 3 <= len(l) <= 202 or not _tam(l[0], 1, 2) or not _tam(l[1], 1, 3):
            return None
        kalan, turlar, k = [0, int(d["p"]), int(d["p"])], [], int(l[0])
        for i in range(2, len(l)):
            p, son = l[i], i == len(l) - 1
            if not _tam(p, 0, 180) or p not in TUR_PUANLARI:
                return None
            p = int(p)
            if (no, i - 2) in cevir:
                k = 3 - k
            y = kalan[k] - p
            if y < 0 or y == 1 or (y == 0) != son:
                return None
            if son:
                n = en_az_ok(p)
                if not n or l[1] < n:
                    return None
            kalan[k] = y
            turlar.append((k, p))
            k = 3 - k
        oyunlar.append({"baslayan": int(l[0]), "kazanan": turlar[-1][0], "ok": int(l[1]), "bitis": turlar[-1][1], "turlar": turlar})
    firsatlar = []
    if "f" in d:
        if not isinstance(d["f"], list) or len(d["f"]) > 9:
            return None
        for f in d["f"]:
            if not isinstance(f, dict) or not _tam(f.get("o"), 0, 8):
                return None
            if f.get("t") == "duello":
                if not all(isinstance(f.get(x), str) and _SEMT.fullmatch(f[x]) for x in ("a", "b")):
                    return None
                firsatlar.append({"o": int(f["o"]), "t": "duello", "a": f["a"], "b": f["b"]})
            elif f.get("t") == "kira":
                firsatlar.append({"o": int(f["o"]), "t": "kira"})
            else:
                return None
    i = {"ferhat": 0, "volkan": 0}
    if "i" in d:
        if not isinstance(d["i"], dict) or not all(_tam(d["i"].get(t), 0, 9999) for t in TARAFLAR):
            return None
        i = {t: int(d["i"][t]) for t in TARAFLAR}
    bas = mac_basi_ac(d["m"]) if "m" in d else None
    if "m" in d and bas is None:
        return None
    ozel = []
    if "x" in d:
        if not isinstance(d["x"], list) or len(d["x"]) > 200:
            return None
        gor = set()
        for x in d["x"]:
            if not isinstance(x, list) or len(x) != 3 or not _tam(x[0], 0, len(oyunlar) - 1) or x[2] not in ("d", "t"):
                return None
            oy = oyunlar[int(x[0])]
            if not _tam(x[1], 0, len(oy["turlar"]) - 1) or (x[0], x[1]) in gor or oy["turlar"][int(x[1])][1] not in (UC_DOUBLE if x[2] == "d" else UC_TRIPLE) \
                    or (x[1] == len(oy["turlar"]) - 1 and oy["ok"] < 3):
                return None
            gor.add((x[0], x[1]))
            ozel.append((int(x[0]), int(x[1]), x[2]))
    return {"oyunlar": oyunlar, "firsatlar": firsatlar, "izleyici": i, "bas": bas, "ozel": ozel}


def karma32(s):
    """Yazıdan 32 bit sayı (FNV-1a + son karıştırma); tarayıcıdakiyle aynı."""
    h = 0x811C9DC5
    for c in s:
        h = ((h ^ (ord(c) & 255)) * 0x01000193) & 0xFFFFFFFF
    h ^= h >> 16
    h = (h * 0x85EBCA6B) & 0xFFFFFFFF
    h ^= h >> 13
    h = (h * 0xC2B2AE35) & 0xFFFFFFFF
    return h ^ (h >> 16)


# ------------------------------------------------------------ otel, sahiplik, değer
def otel_fiyati(s, o):
    return o["otelFiyat"][str(s["grup"])]


def cogunluk(s, o):
    """Semtin sahibi olmak için gereken otel sayısı: yarısından fazlası."""
    return otel_sayisi(s, o) // 2 + 1


def otelleri(d, s, t):
    x = d["semtler"].get(s["id"])
    return x[t] if x else 0


def bos_otel(d, s, o):
    return otel_sayisi(s, o) - otelleri(d, s, "ferhat") - otelleri(d, s, "volkan")


def ev_mi(d, sid):
    return sid in (d["evler"]["ferhat"], d["evler"]["volkan"])


def semt_yuzdesi(etkiler, semt, t, zaman, o):
    y = 100
    for e in etkiler:
        if e["tur"] == "olay" and e["semt"] == semt and e["bas"] <= zaman < e["bitis"]:
            y = y * e["yuzde"] // 100
    y = max(o["olaylar"]["enAz"], min(o["olaylar"]["enCok"], y))
    for e in etkiler:
        if e["tur"] == "zam" and e["semt"] == semt and e["kim"] == t and e["bas"] <= zaman < e["bitis"]:
            y = y * e["yuzde"] // 100
    return y


def semt_kirasi(d, s, t, o, zaman=None):
    """Tarafın bir semtten bir gecede alacağı kira."""
    zaman = d.get("an", 0) if zaman is None else zaman
    x, etkiler = d["semtler"].get(s["id"]), d.get("etkiler") or []
    if not x:
        return 0
    n, ev = x[t], x.get("ev", 0) * o["ev"]["kira"] if x["sahip"] == t else 0
    if n:
        for e in etkiler:
            if e["tur"] == "kapali" and e["semt"] == s["id"] and e["kim"] == t and e["bas"] <= zaman < e["bitis"]:
                n -= 1
    if n <= 0:
        return ev
    return bina_kirasi(s, t, n, o, zaman) * (o["sahipKira"] if x["sahip"] == t else 100) * (semt_yuzdesi(etkiler, s["id"], t, zaman, o) if etkiler else 100) // 10_000 + ev


def kira_toplami(d, t, semtler=None, o=None, zaman=None):
    """Bir gecede bütün otellerden gelen kira (süren etkilerle)."""
    semtler, o = semtler or semtler_listesi(), o or oranlar()
    zaman = d.get("an", 0) if zaman is None else zaman
    k, y, semt = 0, 100, d["semtler"]
    for s in semtler:
        if semt.get(s["id"]) and semt[s["id"]][t]:
            k += semt_kirasi(d, s, t, o, zaman)
    for e in d.get("etkiler") or []:
        if e["tur"] == "gunluk" and e["kim"] in (None, t) and e["bas"] <= zaman < e["bitis"]:
            y = y * e["yuzde"] // 100
    return k * min(y, o["gunlukKiraTavani"]) // 100


def yapi_toplami(d, t, simgeler=None, o=None):
    """Bir gecede yapılardan gelen (sınırlı)."""
    simgeler, o = simgeler or simge_listesi(), o or oranlar()
    return min(sum(o["yapiGelir"][s["tur"]] for s in simgeler if s["tur"] != "ibadet" and d["simgeler"].get(s["id"]) == t), o["yapiGunluk"])


def sehir_degeri(d, t, semtler=None, o=None):
    semtler, o = semtler or semtler_listesi(), o or oranlar()
    v = 0
    for s in semtler:
        x = d["semtler"].get(s["id"])
        if not x:
            continue
        v += x[t] * o["sehirDegeri"]["otel"][str(s["grup"])]
        if x["sahip"] == t:
            v += o["sehirDegeri"]["semt"][str(s["grup"])] + x.get("ev", 0) * o["ev"]["deger"]
    return v + sum(o["sehirDegeri"]["simge"] for k in d["simgeler"].values() if k == t)


# ------------------------------------------------------------ komşuluk, satın alma
def adimlar(d, t, semtler):
    """Tarafın otellerinden her semte kaç adım (ulaşılamayan yok)."""
    var = {s["id"] for s in semtler}
    l = [s["id"] for s in semtler if otelleri(d, s, t)]
    m, n, k = {i: 0 for i in l}, 0, komsular()
    while l:
        n += 1
        y = []
        for i in l:
            for b in k.get(i, ()):
                if b in var and b not in m:
                    m[b] = n
                    y.append(b)
        l = y
    return m


def alinabilir(d, t, semtler=None, o=None):
    """Tarafın şu an otel alabileceği semtler; çevresi kapandıysa en yakın boş semt."""
    semtler, o = semtler or semtler_listesi(), o or oranlar()
    if not d["evler"]["ferhat"] or not d["evler"]["volkan"]:
        return []
    m = adimlar(d, t, semtler)
    bos = [s["id"] for s in semtler if s["id"] in m and s["id"] != d["evler"][rakip(t)] and bos_otel(d, s, o) > 0]
    en = max(1, min((m[i] for i in bos), default=1))
    return [i for i in bos if m[i] <= en]


def alim_tutari(d, t, s, adet, o):
    n = adet * otel_fiyati(s, o)
    return n // 2 if d["ekler"][t]["yarim"] > 0 else n


def alim_dene(d, t, sid, adet, semtler, o, tanim=None):
    s = tanim.get(sid) if tanim else next((x for x in semtler if x["id"] == sid), None)
    if not s:
        return "semt-yok"
    if adet < 1:
        return "gecersiz"
    if not d["evler"]["ferhat"] or not d["evler"]["volkan"]:
        return "ev-yok"
    if d["evler"][rakip(t)] == sid:
        return "ev-semti"
    if bos_otel(d, s, o) < adet:
        return "otel-kalmadi"
    if not otelleri(d, s, t) and not any((d["semtler"].get(k) or {}).get(t) for k in komsular().get(sid, ())) and sid not in alinabilir(d, t, semtler, o):
        return "uzak"
    return "para-yetmiyor" if alim_tutari(d, t, s, adet, o) > d["bakiye"][t] else None


def big_fish_semtleri(d, t, semtler=None, o=None):
    semtler, o = semtler or semtler_listesi(), o or oranlar()
    return [s["id"] for s in semtler if s["grup"] <= o["atisOdul"]["bigFishGrup"] and not d["semtler"][s["id"]]["sahip"] and not ev_mi(d, s["id"])
            and otelleri(d, s, t) + bos_otel(d, s, o) >= cogunluk(s, o)]


def _kiyas(a, b):
    """JavaScript sıralaması: fark NaN ise sıradaki ölçüte geçilir."""
    for x, y in ((an(a["baslangic"]), an(b["baslangic"])), (an(a["bitis"]), an(b["bitis"]))):
        f = x - y
        if f == f and f != 0:
            return -1 if f < 0 else 1
    return -1 if a["id"] < b["id"] else 1


def _ay_baslari(bas, son):
    """Ay başları (İstanbul): (bas, son] aralığındaki her ayın ilk anı."""
    g = time.gmtime((bas + IST) // 1_000_000)
    y, a, sonuc = g.tm_year, g.tm_mon, []
    for _ in range(1200):
        a += 1
        if a > 12:
            y, a = y + 1, 1
        t = calendar.timegm((y, a, 1, 0, 0, 0)) * 1_000_000 - IST
        if t > son:
            break
        if t > bas:
            sonuc.append((t, "%d-%02d" % (y, a)))
    return sonuc


def _gece_yarilari(bas, son):
    """Gece yarıları (İstanbul): (bas, son]."""
    sonuc, n = [], (bas + IST) // GUN + 1
    for _ in range(20_000):
        t = n * GUN - IST
        if t > son:
            break
        sonuc.append((t, "%04d-%02d-%02d" % time.gmtime(n * 86400)[:3]))
        n += 1
    return sonuc


def _iso(t):
    ms = t // 1000
    g = time.gmtime(ms // 1000)
    return "%04d-%02d-%02dT%02d:%02d:%02d.%03dZ" % (g[:6] + (ms % 1000,))


def mac_dokumu(m, hamleler):
    """Bir maçın dökümü (varsa ve oyun sırasıyla tutuyorsa): aynı başlangıçlı son tutarlı kayıt."""
    oyunlar = m.get("oyunlar")
    if not oyunlar:
        return None
    b, son, en = an(m["baslangic"]), an(m["bitis"]) + DOKUM_PAYI, None
    for h in hamleler:
        if h.get("tur") != "dokum" or an(h.get("baslangic")) != b:
            continue
        z = an(h.get("zaman"))
        if not z <= son or (en and (z, h["id"]) < en[:2]):
            continue
        d = dokum_ac(h.get("veri"))
        if d and [x["kazanan"] for x in d["oyunlar"]] == list(oyunlar):
            en = (z, h["id"], d)
    return en[2] if en else None


def kart_haklari(oyunlar, o):
    """Kart hakları, sırayla: 180 atan ya da tek okla bitiren (oyuncu başına sınırlı): [(oyuncu, oyun, neden, no)]"""
    l, say = [], [0, 0, 0]
    if not o["sansKartlari"]["acik"]:
        return l

    def ekle(oyuncu, oyun, neden):
        if say[oyuncu] < o["sansKartlari"]["macBasinaEnFazla"]:
            say[oyuncu] += 1
            l.append((oyuncu, oyun, neden, say[oyuncu]))
    for i, x in enumerate(oyunlar):
        for k, p in x["turlar"]:
            if p == 180:
                ekle(k, i, "180")
        if x["ok"] == 1:
            ekle(x["kazanan"], i, "tek-ok")
    return l


def atis_haklari(oyunlar, ozel, o):
    """Özel atış ödülleri: bir tur en çok bir ödül, aynı ödül oyuncu başına sınırlı (Big Fish sınırsız): [(oyuncu, oyun, tur, ne, bitirdi)]"""
    l, say, isaret = [], {"double": [0, 0, 0], "triple": [0, 0, 0]}, {(a, b): c for a, b, c in ozel}
    for i, x in enumerate(oyunlar):
        for j, (k, p) in enumerate(x["turlar"]):
            e = isaret.get((i, j))
            ne = "big-fish" if p == 170 else "triple" if p == 180 or e == "t" else "double" if e == "d" else None
            if not ne:
                continue
            if ne != "big-fish":
                say[ne][k] += 1
                if say[ne][k] > o["atisOdul"]["macBasina"]:
                    continue
            l.append((k, i, j, ne, ne == "big-fish" and x["kazanan"] == k and j == len(x["turlar"]) - 1))
    return l


def kart_cek(baslangic, kim, no, haric, o):
    l = [k for k in o["sansKartlari"]["kartlar"] if k["id"] not in haric]
    r = karma32("%d|%s|%d|kart" % (an(baslangic) // 1000, kim, no)) % sum(k["agirlik"] for k in l)
    for k in l:
        r -= k["agirlik"]
        if r < 0:
            return k
    return l[0]


class _Defter:
    """Durumu değiştiren her şey buradan geçer; değişenler sıradaki olayın fişine yazılır (k kasa, p otel, s sahip)."""

    def __init__(self, d, semtler, o):
        self.d, self.semtler, self.o, self.f = d, semtler, o, {}
        self.tanim = {s["id"]: s for s in semtler}

    def kasa(self, t, n):
        m = max(n, -self.d["bakiye"][t])
        if m:
            self.d["bakiye"][t] += m
            k = self.f.setdefault("k", {})
            k[t] = k.get(t, 0) + m
            if not k[t]:
                del k[t]
            if not k:
                del self.f["k"]
        return m

    def otel(self, s, t, n):
        if not n:
            return
        x = self.d["semtler"][s["id"]]
        x[t] += n
        self.f.setdefault("p", []).append([s["id"], t, n])
        c = cogunluk(s, self.o)
        y = "ferhat" if x["ferhat"] >= c else "volkan" if x["volkan"] >= c else None
        if y != x["sahip"]:
            l = self.f.setdefault("s", [])
            e = next((q for q in l if q[0] == s["id"]), None)
            if e is None:
                l.append([s["id"], y, x["sahip"]])
            else:
                e[1] = y
                if e[1] == e[2]:
                    l.remove(e)
                if not l:
                    del self.f["s"]
            x["sahip"] = y

    def gecir(self, s, veren, n=1):
        self.otel(s, veren, -n)
        self.otel(s, rakip(veren), n)

    def yaz(self, **x):
        self.d["olaylar"].append(dict(x, **self.f))
        self.f = {}


def _sec(tohum, l, ek=""):
    return l[karma32("%s|semt%s" % (tohum, ek)) % len(l)] if l else None


def _bedava_yer(b, t):
    """Bedava otelin gideceği yer: önce kendi semtleri, yoksa oteli olan yerler."""
    l = [s for s in b.semtler if otelleri(b.d, s, t) > 0 and bos_otel(b.d, s, b.o) > 0]
    return [s for s in l if b.d["semtler"][s["id"]]["sahip"] == t] or l


def kart_uygula(b, k, kim, tohum, t):
    """Kartın etkisini duruma işler. Uygulanacak yer yoksa yerine küçük bir akçe gelir."""
    d, semtler, o = b.d, b.semtler, b.o
    y, tur, semt = rakip(kim), k["tur"], d["semtler"]

    def yerine():
        return {"akce": {kim: b.kasa(kim, o["sansKartlari"]["yerineAkce"])}, "yerine": True}

    def acik_otel(s, z):
        return otelleri(d, s, z) > sum(1 for e in d["etkiler"] if e["tur"] == "kapali" and e["semt"] == s["id"]
                                       and e["kim"] == z and e["bitis"] > t)

    def gunluk(z):
        d["etkiler"].append({"tur": "gunluk", "semt": "", "kim": z, "yuzde": k["yuzde"], "bas": t, "bitis": t + GUN, "kaynak": k["id"]})
        return {"kira": {"kim": z, "yuzde": k["yuzde"]}}
    if tur == "mac-kira":
        return gunluk(None)
    if tur == "rakip-kira":
        return gunluk(y)
    if tur == "yarim":
        d["ekler"][kim]["yarim"] += 1
        return {"ek": "yarim"}
    if tur == "duello-red":
        d["ekler"][kim]["duelloRed"] += 1
        return {"ek": "duelloRed"}
    if tur == "rakipten":
        m = -b.kasa(y, -k["akce"])
        b.kasa(kim, m)
        return {"akce": {kim: m, y: -m}}
    if tur == "kasadan":
        return {"akce": {kim: b.kasa(kim, k["akce"])}}
    if tur == "kasaya":
        return {"akce": {kim: b.kasa(kim, -k["akce"])}}
    if tur == "otel-kapat":
        l = []
        for z in (TARAFLAR if k["kime"] == "iki" else (y,)):
            s = _sec(tohum, [x for x in semtler if acik_otel(x, z)], "|" + z)
            if s:
                l.append({"semt": s["id"], "kim": z})
        if not l:
            return yerine()
        for x in l:
            d["etkiler"].append({"tur": "kapali", "semt": x["semt"], "kim": x["kim"], "yuzde": 0, "bas": t,
                                 "bitis": t + k["gun"] * GUN, "kaynak": k["id"]})
        return {"kapali": l}
    if tur == "zam":
        s = _sec(tohum, [x for x in semtler if semt[x["id"]]["sahip"] == kim])
        if not s:
            return yerine()
        d["etkiler"].append({"tur": "zam", "semt": s["id"], "kim": kim, "yuzde": k["yuzde"], "bas": t,
                             "bitis": t + k["gun"] * GUN, "kaynak": k["id"]})
        return {"zam": {"semt": s["id"], "yuzde": k["yuzde"]}}
    if tur in ("bedava-otel", "bos-otel"):
        if tur == "bedava-otel":
            l = _bedava_yer(b, kim)
        else:
            yer = set(alinabilir(d, kim, semtler, o))
            l = [x for x in semtler if x["id"] in yer and not semt[x["id"]]["sahip"] and not ev_mi(d, x["id"]) and x["grup"] <= k["enCokGrup"]]
        s = _sec(tohum, l)
        if not s:
            return yerine()
        b.otel(s, kim, 1)
        return {"otel": s["id"]}
    if tur in ("geri-otel", "otel-kap"):
        s = _sec(tohum, [x for x in semtler if otelleri(d, x, y) > 0 and not ev_mi(d, x["id"])
                         and (semt[x["id"]]["sahip"] == kim if tur == "geri-otel" else x["grup"] <= k["enCokGrup"])])
        if not s:
            return yerine()
        b.gecir(s, y)
        return {"kapilan": s["id"]}
    # ev
    s = _sec(tohum, [x for x in semtler if semt[x["id"]]["sahip"] == kim and semt[x["id"]].get("ev", 0) + k["adet"] <= o["ev"]["semtSiniri"]])
    if not s:
        return yerine()
    semt[s["id"]]["ev"] = semt[s["id"]].get("ev", 0) + k["adet"]
    return {"ev": {"semt": s["id"], "adet": k["adet"]}}


# ------------------------------------------------------------ maç başı: Büyük Maç, özel leg, otel düellosu
def mac_basligi(d, baslangic, semtler, simgeler, o):
    """Setin duyuruları, başlangıç anından ve o anki haritadan."""
    ms, B, buyuk, ozel = an(baslangic) // 1000, o["buyukMac"], None, None

    def h(k, n):
        return karma32("%d|%s" % (ms, k)) % n
    if not d["sonBuyuk"] and h("buyuk", B["kacta"]) == 0:
        l = [s for s in simgeler if s["tur"] != "ibadet" and (s["id"] not in d["yapiMac"] or d["sayilanMac"] - d["yapiMac"][s["id"]] >= B["dinlenme"])]
        ag = [1 if d["simgeler"].get(s["id"]) else B["sahipsizKat"] for s in l]
        if l:
            r = h("yapi", sum(ag))
            for s, a in zip(l, ag):
                r -= a
                if r < 0:
                    buyuk = s["id"]
                    break
    if d["evler"]["ferhat"] and d["evler"]["volkan"]:
        af, av, semt, en, adet = adimlar(d, "ferhat", semtler), adimlar(d, "volkan", semtler), None, None, o["ozelLeg"]["adet"]
        for s in semtler:
            i = s["id"]
            if d["semtler"][i]["sahip"] or ev_mi(d, i) or bos_otel(d, s, o) < adet or i not in af or i not in av:
                continue
            k = (max(af[i], av[i]), af[i] + av[i])
            if en is None or k < en:
                en, semt = k, i
        vs = [s["id"] for s in semtler if otelleri(d, s, "volkan") and not ev_mi(d, s["id"])]
        cift, kom = [], komsular()
        if vs:
            for s in semtler:
                a = s["id"]
                if otelleri(d, s, "ferhat") and not ev_mi(d, a):
                    k = kom.get(a, ())
                    cift.extend((a, b) for b in vs if a == b or b in k)
        leg = 1 + h("ozel-leg", 4)
        if cift and (not semt or h("sinir", 100) < o["ozelLeg"]["sinirYuzde"]):
            a, b = cift[h("cift", len(cift))]
            ozel = {"leg": leg, "tur": "sinir", "semt": semt, "a": a, "b": b}
        elif semt:
            ozel = {"leg": leg, "tur": "bos", "semt": semt}
    return {"buyuk": buyuk, "ozel": ozel}


def teklif_dene(d, t, l, ozel, tanim, o):
    """Bu otel düellosu teklifi neden yapılamaz (None: yapılabilir). l: bu maçta daha önce yapılanlar"""
    y, a, b = rakip(t["k"]), tanim.get(t["a"]), None if t["b"] is None else tanim.get(t["b"])
    if not a or (t["b"] is not None and not b) or not 0 <= t["o"] <= 4:
        return "gecersiz"
    if (ozel and ozel["leg"] == t["o"]) or any(x["o"] == t["o"] and not x.get("r") for x in l):
        return "leg-dolu"
    if sum(1 for x in l if x["k"] == t["k"]) >= o["teklif"]["oyuncuBasina"]:
        return "teklif-dolu"
    if ev_mi(d, a["id"]) or (b and ev_mi(d, b["id"])):
        return "ev-semti"
    if not otelleri(d, a, y):
        return "rakibin-degil"
    uygun = (otelleri(d, b, t["k"]) > 0 and abs(a["grup"] - b["grup"]) <= o["teklif"]["grupFarki"]) if b else d["bakiye"][t["k"]] >= otel_fiyati(a, o)
    return None if uygun else "karsilik-yok"


def _mac_ici(b, m, t, dk, bs):
    """Maç içi olaylar, leg leg: kartlar, atış ödülleri, özel leg, otel düellosu."""
    d, semtler, o, z, mid = b.d, b.semtler, b.o, m["bitis"], m["id"]
    mb, A, ms = dk["bas"], o["atisOdul"], an(m["baslangic"]) // 1000
    kim_no = {1: taraf(m["oyuncu1"], o), 2: taraf(m["oyuncu2"], o)}
    hak, atis = kart_haklari(dk["oyunlar"], o), atis_haklari(dk["oyunlar"], dk["ozel"], o) if mb is not None else []
    cekilen, gecerli, oz = {x: [] for x in TARAFLAR}, [], bs["ozel"] if bs else None
    teklifler = (mb or {}).get("t") or []
    for i, x in enumerate(teklifler):
        if teklif_dene(d, x, teklifler[:i], oz, b.tanim, o):
            continue
        y, edilir = rakip(x["k"]), not d["itirazli"][x["k"]]
        if x.get("r") == 2 and d["ekler"][y]["duelloRed"] > 0:
            d["ekler"][y]["duelloRed"] -= 1
            d["itirazli"][x["k"]] = False
            b.yaz(tur="duello-red", zaman=z, macId=mid, kim=y, istenen=x["a"])
            continue
        if x.get("r") == 1 and edilir:
            d["itirazli"][x["k"]] = True
            continue
        d["itirazli"][x["k"]] = False
        gecerli.append(x)
    for i, oy in enumerate(dk["oyunlar"]):
        for oyuncu, oyun, neden, no in hak:
            if oyun != i:
                continue
            kim = kim_no[oyuncu]
            kart = kart_cek(m["baslangic"], kim, no, cekilen[kim], o)
            cekilen[kim].append(kart["id"])
            etki = kart_uygula(b, kart, kim, "%d|%s|%d" % (ms, kim, no), t)
            b.yaz(tur="kart", zaman=z, macId=mid, kim=kim, kart=kart["id"], neden=neden, oyun=i + 1, etki=etki)
        for oyuncu, oyun, j, ne, bitirdi in atis:
            if oyun != i:
                continue
            kim, semt = kim_no[oyuncu], None
            akce = A["ucDouble"] if ne == "double" else A["ucTriple"] if ne == "triple" else A["bigFish"] if bitirdi else A["bigFishBitmeden"]
            if ne == "triple":
                s = _sec("%d|%s|%d|%d|triple" % (ms, kim, i, j), _bedava_yer(b, kim))
                if s:
                    b.otel(s, kim, 1)
                    semt = s["id"]
            if bitirdi:
                if big_fish_semtleri(d, kim, semtler, o):
                    d["haklar"].append({"tur": "big-fish", "macId": mid, "no": i, "kim": kim, "zaman": z})
                else:
                    akce += A["bigFish"]
            b.yaz(tur="atis", zaman=z, macId=mid, kim=kim, ne=ne, oyun=i + 1, bitirdi=bitirdi, akce=b.kasa(kim, akce), semt=semt)
        if mb is None:
            continue
        kazanan = kim_no[oy["kazanan"]]
        kaybeden = rakip(kazanan)
        if oz and oz["leg"] == i:
            s = b.tanim.get(oz["b"] if kazanan == "ferhat" else oz["a"]) if oz["tur"] == "sinir" and not mb.get("i") else None
            q = b.tanim.get(oz["semt"]) if oz["semt"] else None
            if s and otelleri(d, s, kaybeden) and not ev_mi(d, s["id"]):
                b.gecir(s, kaybeden)
                b.yaz(tur="ozel-leg", zaman=z, macId=mid, kazanan=kazanan, oyun=i + 1, ne="sinir", semt=s["id"], adet=1)
            elif q:
                n = min(o["ozelLeg"]["adet"], bos_otel(d, q, o))
                if n > 0:
                    b.otel(q, kazanan, n)
                    b.yaz(tur="ozel-leg", zaman=z, macId=mid, kazanan=kazanan, oyun=i + 1, ne="bos", semt=q["id"], adet=n)
        x = next((q for q in gecerli if q["o"] == i), None)
        if not x:
            continue
        s = b.tanim.get(x["a"] if kazanan == x["k"] else x["b"])
        if s and otelleri(d, s, kaybeden):
            b.gecir(s, kaybeden)
            b.yaz(tur="otel-duello", zaman=z, macId=mid, kim=x["k"], kazanan=kazanan, oyun=i + 1, semt=s["id"], akce=0)
        else:
            n = -b.kasa(kaybeden, -otel_fiyati(b.tanim[x["a"]], o))
            b.kasa(kazanan, n)
            b.yaz(tur="otel-duello", zaman=z, macId=mid, kim=x["k"], kazanan=kazanan, oyun=i + 1, semt=None, akce=n)


def eski_sonuc_ac(v):
    """Elle girilen eski sonuç; bozuksa None."""
    if not isinstance(v, dict) or not _tam(v.get("n"), 1, 999) or not _tam(v.get("f"), 0, 20) or not _tam(v.get("v"), 0, 20) \
            or not _tam(v.get("d"), 0, 1_000_000) or not _tam(v.get("o"), 0, 1) or v["f"] + v["v"] < 1:
        return None
    y = {k: int(v[k]) for k in ("n", "f", "v", "d", "o")}
    if "s" in v:
        if not isinstance(v["s"], str) or not _KIMLIK.fullmatch(v["s"]) or v["f"] >= SERI_HEDEF or v["v"] >= SERI_HEDEF:
            return None
        if v["s"]:
            y["s"] = v["s"]
    return y


def _no(x):
    return int(x) if isinstance(x, str) and re.fullmatch(r"[0-9]{1,18}", x) else -1


def _eski_seri(s, zaman, seriler):
    """'yeni' yazılmışsa kayıttan sonra açılan ilk seri (henüz açılmadıysa 'yeni')."""
    if s != "yeni":
        return s
    l = [x for x in seriler if an(x.get("olusturmaZamani")) > an(zaman)]
    return min(l, key=lambda x: x["no"])["id"] if l else s


def eski_sonuclar(hamleler, seriler=()):
    sil, l = {_no(h.get("hedef")) for h in hamleler if h.get("tur") == "eski-sonuc-sil"}, []
    for h in sorted((x for x in hamleler if x.get("tur") == "eski-sonuc"), key=lambda x: x["id"]):
        v = eski_sonuc_ac(h.get("veri"))
        if v and v.get("s"):
            v["s"] = _eski_seri(v["s"], h["zaman"], seriler)
        if v and h["id"] not in sil and not any(x["n"] == v["n"] or (v.get("s") and x.get("s") == v["s"]) for x in l):
            l.append(dict(v, id=h["id"], kim=h["kim"], zaman=h["zaman"]))
    for h in sorted((x for x in hamleler if x.get("tur") == "eski-odendi"), key=lambda x: x["id"]):
        e = next((x for x in l if x["id"] == _no(h.get("hedef")) and x["id"] < h["id"]), None)
        y = h["veri"].get("o") if isinstance(h.get("veri"), dict) else None
        if e is None or not _tam(y, 0, 1):
            continue
        e["o"] = int(y)
        e.pop("oz", None)
        if y:
            e["oz"] = h["zaman"]
    return l


def hesapla(g, semtler=None, simgeler=None, o=None):
    """Kayıtlardan oyunun tamamını hesaplar. g = {"maclar", "seriler", "hamleler", "olaylar"?, "simdi"? (ms), "canli"?}"""
    semtler = semtler or semtler_listesi()
    simgeler = simgeler or simge_listesi()
    o = o or oranlar()
    yapi = {s["id"] for s in simgeler if s["tur"] != "ibadet"}
    bas = an(o["baslangic"])
    d = {
        "semtler": {s["id"]: {"sahip": None, "ferhat": 0, "volkan": 0} for s in semtler}, "simgeler": {},
        "bakiye": {t: o["baslangicBakiyesi"] for t in TARAFLAR}, "evler": {"ferhat": None, "volkan": None}, "evSecen": None, "evSecenF": None, "evKilit": False,
        "alimlar": [], "eskiler": eski_sonuclar(g["hamleler"], g["seriler"]), "haklar": [], "kilit": None,
        "olaylar": [], "reddedilen": [], "sayilanMac": 0,
        "etkiler": [], "ekler": {t: {"yarim": 0, "duelloRed": 0} for t in TARAFLAR}, "itirazli": {t: False for t in TARAFLAR},
        "yapiMac": {}, "sonBuyuk": False, "baskan": None, "baskanlar": [], "bas": None, "an": bas,
    }
    b = _Defter(d, semtler, o)
    tanim = b.tanim

    def set_akce(m):
        return o["setAkce"][str(max(1, min(5, abs(m["skor1"] - m["skor2"]))))]

    aday = []
    for m in g["maclar"]:
        x, y = taraf(m["oyuncu1"], o), taraf(m["oyuncu2"], o)
        if x and y and x != y and math.isfinite(an(m["bitis"])):
            aday.append(m)
    # Aynı anda başlamış iki kayıt tek maçtır: silinmemişlerin ilk biteni sayılır
    tek = {}
    for m in aday:
        x = an(m["baslangic"])
        if not m.get("silindi") and math.isfinite(x):
            e = tek.get(x)
            if e is None or (an(m["bitis"]), m["id"]) < (an(e["bitis"]), e["id"]):
                tek[x] = m
    teklenmis = [m for m in aday if tek.get(an(m["baslangic"]), m) is m]
    maclar = [m for m in teklenmis if an(m["bitis"]) >= bas]
    mac_bul = {m["id"]: m for m in maclar}
    # Oyundan önce bitmiş maçların karşılığı: yalnız akçe, kişi başına tek satır
    for t in TARAFLAR:
        l = [m for m in teklenmis if not m.get("silindi") and an(m["bitis"]) < bas and taraf(m["kazanan"], o) == t and m["skor1"] != m["skor2"]]
        if l:
            akce = b.kasa(t, sum(set_akce(m) for m in l))
            b.yaz(tur="eski-mac", zaman=o["baslangic"], kim=t, mac=len(l), akce=akce)

    mac_sonu = {}
    for m in g["maclar"]:
        x, z = an(m["baslangic"]), an(m["bitis"])
        if math.isfinite(x) and math.isfinite(z):
            mac_sonu[x] = max(mac_sonu.get(x, 0), z)

    def gec_kalmis(h):
        son = mac_sonu.get(an(h.get("baslangic")))
        return son is not None and an(h.get("zaman")) > son + ILK_OYUN_PAYI

    ilk_oyun = {}
    for h in g["hamleler"]:
        if h.get("tur") == "ilk-oyun" and not gec_kalmis(h):
            x, z = an(h.get("baslangic")), an(h.get("zaman"))
            if math.isfinite(x) and math.isfinite(z):
                ilk_oyun[x] = min(ilk_oyun.get(x, z), z)

    def mac_ani(m):
        return max(an(m["bitis"]), ilk_oyun.get(an(m["baslangic"]), 0))

    # Seriyi bitiren maç (süren seri eski skordan başlamış olabilir)
    bitiren = {}
    for s in g["seriler"]:
        x, y = taraf(s["oyuncu1"], o), taraf(s["oyuncu2"], o)
        if not x or not y or x == y:
            continue
        e = next((q for q in d["eskiler"] if q.get("s") == s["id"]), {"f": 0, "v": 0})
        say = {"ferhat": e["f"], "volkan": e["v"]}
        for m in sorted((m for m in g["maclar"] if m.get("seriId") == s["id"] and not m.get("silindi")), key=functools.cmp_to_key(_kiyas)):
            k = taraf(m["kazanan"], o)
            if not k:
                continue
            say[k] += 1
            if say[k] >= SERI_HEDEF:
                bitiren[m["id"]] = (s, k)
                break

    dokumler = {}
    for h in g["hamleler"]:
        if h.get("tur") == "dokum" and math.isfinite(an(h.get("baslangic"))):
            dokumler.setdefault(an(h["baslangic"]), []).append(h)
    acik = {}
    for m in maclar:
        x = None if m.get("silindi") else mac_dokumu(m, dokumler.get(an(m["baslangic"]), []))
        if x:
            acik[m["id"]] = x

    isler = [(mac_ani(m), 2, 0, m["id"], "mac", m) for m in maclar]
    isler.extend((an(m["baslangic"]), 5, 0, "b" + m["id"], "bas", m["baslangic"]) for m in maclar if m["id"] in acik and acik[m["id"]]["bas"] is not None)
    if g.get("canli") and math.isfinite(an(g["canli"])):
        isler.append((an(g["canli"]), 6, 0, "canli", "bas", g["canli"]))
    for h in g["hamleler"]:
        z = an(h.get("zaman"))
        if not math.isfinite(z) or h.get("tur") not in _SIRA:
            d["reddedilen"].append({"id": h["id"], "neden": "gecersiz"})
            continue
        m = mac_bul.get(h["hedef"]) if h["tur"] == "big-fish" and h.get("hedef") else None
        t = max(z, mac_ani(m)) if m else z
        if h["tur"] == "simge":
            for mid, (seri, _) in bitiren.items():
                if seri["id"] == h.get("hedef") and mid in mac_bul:
                    t = max(t, mac_ani(mac_bul[mid]))
        isler.append((t, _SIRA[h["tur"]], h["id"], str(h["id"]), "hamle", h))
    for x in g.get("olaylar") or []:
        z = an(x.get("zaman"))
        if z >= bas:
            isler.append((z, 4, x["id"], "o%s" % x["id"], "olay", x))
    d["an"] = max([d["an"]] + [i[0] for i in isler])
    simdi = g.get("simdi")
    if simdi is not None and math.isfinite(simdi):
        d["an"] = max(d["an"], int(math.floor(simdi * 1000)))
    isler.extend((t, -2, 0, gun, "gun", gun) for t, gun in _gece_yarilari(bas, d["an"]))
    isler.extend((t, -1, 0, ay, "ay", ay) for t, ay in _ay_baslari(bas, d["an"]))
    isler.sort(key=lambda x: x[:4])
    basliklar, fish_alan = {}, set()

    def kilit_acik(t):
        if d["kilit"] and t - an(d["kilit"]["zaman"]) >= o["macKilidiSaat"] * 3_600_000_000:
            d["kilit"] = None
        return not d["kilit"]

    def gece(t, gun):
        otel = {k: kira_toplami(d, k, semtler, o, t) for k in TARAFLAR}
        y = {k: yapi_toplami(d, k, simgeler, o) for k in TARAFLAR}
        if not (sum(otel.values()) + sum(y.values())):
            return
        for k in TARAFLAR:
            b.kasa(k, otel[k] + y[k])
        vergi = None
        if d["baskan"]:
            r = rakip(d["baskan"])
            n = (otel[r] + y[r]) * o["baskanlik"]["vergi"] // 100
            b.kasa(r, -n)
            b.kasa(d["baskan"], n)
            vergi = {"kim": d["baskan"], "tutar": n}
        b.yaz(tur="kira", zaman=_iso(t), gun=gun, otel=otel, yapi=y, vergi=vergi)

    def ay_sonu(t, ay):
        if not d["sayilanMac"]:
            return
        deger = {k: sehir_degeri(d, k, semtler, o) for k in TARAFLAR}
        onceki, f, v = d["baskan"], deger["ferhat"], deger["volkan"]
        d["baskan"] = "ferhat" if f > v else "volkan" if v > f else onceki
        d["baskanlar"].append({"ay": ay, "kim": d["baskan"], "deger": deger})
        b.yaz(tur="baskan", zaman=_iso(t), ay=ay, kim=d["baskan"], onceki=onceki, deger=dict(deger))

    son_buyuk, kucuk_gun = [-math.inf], {}

    def olay_isle(x, t):
        O, l = o["olaylar"], [s for s in dict.fromkeys(x["semtler"]) if s in tanim]
        if x["tur"] not in SEHIR_OLAY_TURLERI or not _tam(x["yuzde"], O["enAz"], O["enCok"]) or not 1 <= len(l) <= O["semtSiniri"]:
            return
        if x["boy"] == "buyuk":
            if t - son_buyuk[0] < O["buyukAraGun"] * GUN:
                return
            son_buyuk[0] = t
        else:
            q = (t + IST) // GUN
            if kucuk_gun.get(q, 0) >= O["kucukGunde"]:
                return
            kucuk_gun[q] = kucuk_gun.get(q, 0) + 1
        for s in l:
            d["etkiler"].append({"tur": "olay", "semt": s, "kim": None, "yuzde": x["yuzde"], "bas": t, "bitis": t + O["sureGun"] * GUN, "kaynak": "olay-%s" % x["id"]})
        b.yaz(tur="sehir-olayi", zaman=x["zaman"], olayId=x["id"], boy="buyuk" if x["boy"] == "buyuk" else "kucuk", cesit=x["tur"], semtler=l, yuzde=x["yuzde"])

    def mac_isle(m, t):
        z = m["bitis"]
        d["kilit"] = None
        if m.get("silindi"):
            return
        k = taraf(m["kazanan"], o)
        if not k:
            return
        d["sayilanMac"] += 1
        d["etkiler"] = [e for e in d["etkiler"] if e["bitis"] > t]
        if d["evler"]["ferhat"] and d["evler"]["volkan"]:
            d["evKilit"] = True
        dk = acik.get(m["id"])
        bs = basliklar.get(an(m["baslangic"])) if dk and dk["bas"] is not None else None
        if dk:
            _mac_ici(b, m, t, dk, bs)
        skor = [m["skor1"], m["skor2"]] if taraf(m["oyuncu1"], o) == k else [m["skor2"], m["skor1"]]
        b.yaz(tur="mac", zaman=z, macId=m["id"], kazanan=k, skor=skor, akce=b.kasa(k, set_akce(m)))
        if bs:
            y = bs["buyuk"]
            d["sonBuyuk"] = bool(y)
            if y and dk["bas"].get("y") == y:
                onceki = d["simgeler"].get(y)
                if onceki != k:
                    d["simgeler"][y] = k
                    d["yapiMac"][y] = d["sayilanMac"]
                b.yaz(tur="buyuk-mac", zaman=z, macId=m["id"], kim=k, yapi=y, onceki=onceki)
        if m["id"] in bitiren:
            s, kim = bitiren[m["id"]]
            d["haklar"].append({"tur": "simge", "seriId": s["id"], "seriNo": s["no"], "kim": kim, "zaman": z})
        if dk and dk["izleyici"][k] > 0:
            adet = o["ev"]["izleyici"]
            l = [s for s in semtler if d["semtler"][s["id"]]["sahip"] == k and d["semtler"][s["id"]].get("ev", 0) + adet <= o["ev"]["semtSiniri"]]
            if l:
                x = l[karma32("%d|%s|ev" % (an(m["baslangic"]) // 1000, k)) % len(l)]["id"]
                d["semtler"][x]["ev"] = d["semtler"][x].get("ev", 0) + adet
                b.yaz(tur="ev", zaman=z, macId=m["id"], kim=k, semt=x, adet=adet)

    def ev_sec(h, t):
        semt, konan, ev = h.get("semt"), h.get("konan"), d["evler"]
        yeni = {"ferhat": semt or ev["ferhat"], "volkan": konan or ev["volkan"]}
        deg = [k for k in TARAFLAR if yeni[k] != ev[k]]
        if not semt and not konan:
            return "gecersiz"
        if (bool(semt) and d["evSecenF"] == "ferhat") if h["kim"] == "volkan" else (bool(konan) and d["evSecen"] == "volkan"):
            return "senin-degil"
        if d["evKilit"]:
            return "ev-kilitli"
        if not kilit_acik(t):
            return "mac-basladi"
        if any(yeni[k] and yeni[k] not in tanim for k in TARAFLAR):
            return "semt-yok"
        if yeni["ferhat"] == yeni["volkan"]:
            return "ev-ayni"
        if any(x["kim"] in deg for x in d["alimlar"]):
            return "ev-alim-var"
        for k in deg:
            pay = cogunluk(tanim[yeni[k]], o) if ev[rakip(k)] == yeni[k] and len(deg) == 2 else 0
            if d["semtler"][yeni[k]][rakip(k)] > pay:
                return "semt-dolu"
        for k in deg:
            if ev[k]:
                b.otel(tanim[ev[k]], k, -min(d["semtler"][ev[k]][k], cogunluk(tanim[ev[k]], o)))
        for k in deg:
            s = tanim[yeni[k]]
            b.otel(s, k, min(cogunluk(s, o), bos_otel(d, s, o)))
            ev[k] = yeni[k]
        if konan:
            d["evSecen"] = h["kim"]
        if semt:
            d["evSecenF"] = h["kim"]
        b.yaz(tur="ev-sec", zaman=h["zaman"], kim=h["kim"], evler=dict(ev))
        return None

    def hamle_isle(h, t):
        tur, kim, z, hedef = h["tur"], h["kim"], h["zaman"], h.get("hedef")
        if tur in ESKI_TURLER:
            return None
        if tur == "kart":
            return "kapali"
        if tur == "dokum":
            return None if math.isfinite(an(h.get("baslangic"))) and dokum_ac(h.get("veri")) else "dokum-bozuk"
        if tur == "ilk-oyun":
            if not math.isfinite(an(h.get("baslangic"))) or gec_kalmis(h):
                return "gecersiz"
            d["kilit"] = {"baslangic": h["baslangic"], "zaman": z}
            return None
        if tur == "mac-birakildi":
            if d["kilit"] and an(d["kilit"]["baslangic"]) == an(h.get("baslangic")):
                d["kilit"] = None
            return None
        if tur == "eski-sonuc":
            v = eski_sonuc_ac(h.get("veri"))
            if not v:
                return "gecersiz"
            if not any(x["id"] == h["id"] for x in d["eskiler"]):
                return None if any(x.get("tur") == "eski-sonuc-sil" and _no(x.get("hedef")) == h["id"] for x in g["hamleler"]) else "eski-var"
            if v.get("s") and v["s"] != "yeni" and not any(s["id"] == v["s"] for s in g["seriler"]):
                return "gecersiz"
            b.kasa("ferhat", v["f"] * o["eskiSetAkce"])
            b.kasa("volkan", v["v"] * o["eskiSetAkce"])
            b.yaz(tur="eski-sonuc", zaman=z, hamleId=h["id"], no=v["n"], skor=[v["f"], v["v"]])
            return None
        if tur in ("eski-sonuc-sil", "eski-odendi"):
            if tur == "eski-odendi" and not (isinstance(h.get("veri"), dict) and _tam(h["veri"].get("o"), 0, 1)):
                return "gecersiz"
            var = any(x.get("tur") == "eski-sonuc" and x["id"] == _no(hedef) and x["id"] < h["id"] for x in g["hamleler"])
            iki = any(x.get("tur") == "eski-sonuc-sil" and x["id"] < h["id"] and _no(x.get("hedef")) == _no(hedef) for x in g["hamleler"])
            return None if var and not iki else "eski-yok"
        if tur == "ev-sec":
            return ev_sec(h, t)
        if tur == "al":
            if not kilit_acik(t):
                return "mac-basladi"
            adet = int(hedef) if isinstance(hedef, str) and re.fullmatch(r"[0-9]{1,2}", hedef) else 0
            n = alim_dene(d, kim, h.get("semt"), adet, semtler, o, tanim)
            if n:
                return n
            s = tanim[h["semt"]]
            tutar, yarim = alim_tutari(d, kim, s, adet, o), d["ekler"][kim]["yarim"] > 0
            if yarim:
                d["ekler"][kim]["yarim"] -= 1
            b.kasa(kim, -tutar)
            b.otel(s, kim, adet)
            d["alimlar"].append({"id": h["id"], "kim": kim, "semt": s["id"], "adet": adet, "tutar": tutar, "yarim": yarim, "zaman": z, "mac": d["sayilanMac"]})
            b.yaz(tur="al", zaman=z, hamleId=h["id"], kim=kim, semt=s["id"], adet=adet, tutar=tutar)
            return None
        if tur == "al-geri":
            x = next((q for q in d["alimlar"] if q["id"] == _no(hedef) and q["kim"] == kim), None)
            if not x:
                return "alim-yok"
            if not kilit_acik(t):
                return "mac-basladi"
            if x["mac"] != d["sayilanMac"] or an(z) - an(x["zaman"]) > o["geriAlDakika"] * 60_000_000 or d["semtler"][x["semt"]][kim] < x["adet"]:
                return "gec"
            d["alimlar"].remove(x)
            if x["yarim"]:
                d["ekler"][kim]["yarim"] += 1
            b.kasa(kim, x["tutar"])
            b.otel(tanim[x["semt"]], kim, -x["adet"])
            b.yaz(tur="al-geri", zaman=z, hamleId=x["id"], kim=kim, semt=x["semt"], adet=x["adet"], tutar=x["tutar"])
            return None
        if tur == "big-fish":
            m = mac_bul.get(hedef) if hedef else None
            if not m:
                return "mac-yok"
            if m.get("silindi"):
                return "mac-silinmis"
            l = [x for x in d["haklar"] if x["tur"] == "big-fish" and x["macId"] == m["id"]]
            hak = next((x for x in l if x["kim"] == kim), None)
            if not hak:
                return "kazanan-degil" if l else "odul-alinmis" if m["id"] in fish_alan else "mac-yok"
            s = tanim.get(h.get("semt"))
            if not s:
                return "semt-yok"
            if s["id"] not in big_fish_semtleri(d, kim, semtler, o):
                return "semt-dolu"
            n = cogunluk(s, o) - otelleri(d, s, kim)
            b.otel(s, kim, n)
            d["haklar"].remove(hak)
            fish_alan.add(m["id"])
            b.yaz(tur="big-fish", zaman=z, macId=m["id"], kim=kim, semt=s["id"], adet=n)
            return None
        # simge
        hak = next((x for x in d["haklar"] if x["tur"] == "simge" and x["seriId"] == hedef), None)
        if not hak:
            if any(x["tur"] == "simge" and x["seriId"] == hedef for x in d["olaylar"]):
                return "simge-alinmis"
            if not any(s["id"] == hedef for s in g["seriler"]):
                return "gecersiz"
            return "mac-yok" if any(s["id"] == hedef and mid not in mac_bul for mid, (s, _) in bitiren.items()) else "seri-bitmedi"
        if hak["kim"] != kim:
            return "kazanan-degil"
        if h.get("semt") not in yapi:
            return "simge-yok"
        if d["simgeler"].get(h["semt"]):
            return "simge-alinmis"
        d["simgeler"][h["semt"]] = kim
        d["yapiMac"][h["semt"]] = d["sayilanMac"]
        d["haklar"].remove(hak)
        b.yaz(tur="simge", zaman=z, seriId=hedef, kim=kim, simge=h["semt"])
        return None

    for t, _, _, kimlik, cesit, x in isler:
        if cesit == "mac":
            mac_isle(x, t)
        elif cesit == "gun":
            gece(t, x)
        elif cesit == "ay":
            ay_sonu(t, x)
        elif cesit == "bas":
            basliklar[t] = mac_basligi(d, x, semtler, simgeler, o)
            if kimlik == "canli":
                d["bas"] = basliklar[t]
        elif cesit == "olay":
            olay_isle(x, t)
        else:
            n = hamle_isle(x, t)
            if n:
                d["reddedilen"].append({"id": x["id"], "neden": n})
    d["etkiler"] = [e for e in d["etkiler"] if e["bitis"] > d["an"]]
    return d


def hamle_dene(g, h, semtler=None, simgeler=None, o=None):
    """Yeni hamle (id'siz) şu anki kayıtlara eklenirse geçerli mi? None: geçerli; değilse nedeni (RED_METNI anahtarı)."""
    if h["tur"] in ESKI_TURLER:
        return "eski-tur"
    kimlik = max((x["id"] for x in g["hamleler"]), default=0) + 1
    if h["tur"] == "dokum" and any(an(m["baslangic"]) == an(h.get("baslangic")) for m in g["maclar"]):
        return "dokum-gec"
    yeni = dict(g, hamleler=g["hamleler"] + [dict(h, id=kimlik)])
    sonra = hesapla(yeni, semtler, simgeler, o)["reddedilen"]
    for r in sonra:
        if r["id"] == kimlik:
            return r["neden"]
    if not sonra:
        return None
    once = {r["id"] for r in hesapla(g, semtler, simgeler, o)["reddedilen"]}
    return next((r["neden"] for r in sonra if r["id"] not in once), None)


def kilitli(d, simdi_ms=None, o=None):
    o = o or oranlar()
    if not d["kilit"]:
        return False
    simdi_ms = time.time() * 1000 if simdi_ms is None else simdi_ms
    return simdi_ms * 1000 - an(d["kilit"]["zaman"]) < o["macKilidiSaat"] * 3_600_000_000
