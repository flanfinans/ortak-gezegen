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
    "mac-yok": "Bu maç oyunda sayılmıyor.", "mac-silinmis": "Bu maç silinmiş, ödülü yok.",
    "kazanan-degil": "Ödülü yalnızca maçı kazanan seçebilir.",
    "duello-maci": "Bu maç düello maçıydı; ayrıca ödül seçilmez.", "odul-alinmis": "Bu maçın ödülü zaten alınmış.",
    "semt-yok": "Böyle bir semt yok.", "semt-dolu": "Bu semtin sahibi var.",
    "grup-uymuyor": "Bu semtin değer grubu bu ödüle uymuyor.", "otel-kalmadi": "Bu semtte alınabilecek otel kalmadı.",
    "seri-bitmedi": "Bu seri henüz bitmedi.", "simge-alinmis": "Bu serinin simge yapısı zaten seçilmiş ya da yapı sahipli.",
    "simge-yok": "Böyle bir simge yapı yok.",
    "mac-basladi": "İlk oyun kaydedildi; düello artık ilan edilemez ve değiştirilemez.",
    "duello-var": "Bu maç için zaten bir düello ilan edilmiş.", "duello-yok": "Geri alınacak bir düellon yok.",
    "senin-degil": "Ortaya koyduğun semt senin değil.", "rakibin-degil": "İstediğin semt rakibinin değil.",
    "kapali": "Şans kartını kimse seçemez; maçın dökümünden çekilir.", "gecersiz": "İstek geçersiz.",
    "dokum-bozuk": "Maçın dökümü okunamadı.", "dokum-gec": "Bu maç zaten kaydedilmiş; dökümü sonradan eklenemez.",
    "kart-yok": "Düelloyu reddetme hakkın yok.",
}

_SIRA = {"ilk-oyun": 0, "mac-birakildi": 0, "dokum": 0, "duello": 1, "duello-geri": 1, "duello-red": 1,
         "semt": 3, "otel": 3, "simge": 3, "kart": 3}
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


def kapma_siniri(s, o):
    return int(math.floor(otel_sayisi(s, o) * o["kapmaPayi"]))


def otel_kirasi(s, o):
    return o["grupKira"][str(s["grup"])]


# ------------------------------------------------------------ maç dökümü (src/ortak/istanbul/dokum.ts karşılığı)
_TEK = list(range(1, 21)) + [25]
_CIFT = {n * 2 for n in _TEK}
_OK = {0} | set(_TEK) | _CIFT | {n * 3 for n in range(1, 21)}
_IKI = {a + b for a in _OK for b in _OK}
TUR_PUANLARI = {a + b for a in _IKI for b in _OK}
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


def dokum_ac(d):
    """Dökümü denetleyip açar; tutarsızsa None."""
    if not isinstance(d, dict) or d.get("s") != 1 or isinstance(d.get("s"), bool) or not _tam(d.get("p"), 101, 1001):
        return None
    ham = d.get("l")
    if not isinstance(ham, list) or not 1 <= len(ham) <= 9:
        return None
    oyunlar = []
    for l in ham:
        if not isinstance(l, list) or not 3 <= len(l) <= 202 or not _tam(l[0], 1, 2) or not _tam(l[1], 1, 3):
            return None
        kalan, turlar, k = [0, int(d["p"]), int(d["p"])], [], int(l[0])
        for i in range(2, len(l)):
            p, son = l[i], i == len(l) - 1
            if not _tam(p, 0, 180) or p not in TUR_PUANLARI:
                return None
            p = int(p)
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
    return {"oyunlar": oyunlar, "firsatlar": firsatlar, "izleyici": i}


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


# ------------------------------------------------------------ kira ve değer
def otelleri(d, s, t, o):
    x = d["semtler"].get(s["id"])
    if not x:
        return 0
    if x["sahip"] is None:
        return (x.get("bos") or {}).get(t, 0)
    return otel_sayisi(s, o) - x["kapilan"] if x["sahip"] == t else x["kapilan"]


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
    zaman = d.get("an", 0) if zaman is None else zaman
    x, n, etkiler = d["semtler"].get(s["id"]), otelleri(d, s, t, o), d.get("etkiler") or []
    ev = x.get("ev", 0) * o["ev"]["kira"] if x and x["sahip"] == t else 0
    if n:
        for e in etkiler:
            if e["tur"] == "kapali" and e["semt"] == s["id"] and e["kim"] == t and e["bas"] <= zaman < e["bitis"]:
                n -= 1
    if n <= 0:
        return ev
    return n * otel_kirasi(s, o) * (semt_yuzdesi(etkiler, s["id"], t, zaman, o) if etkiler else 100) // 100 + ev


def kira_toplami(d, t, semtler=None, o=None, zaman=None):
    semtler, o = semtler or semtler_listesi(), o or oranlar()
    return sum(semt_kirasi(d, s, t, o, zaman) for s in semtler)


def sehir_degeri(d, t, semtler=None, o=None):
    semtler, o = semtler or semtler_listesi(), o or oranlar()
    v = 0
    for s in semtler:
        x = d["semtler"].get(s["id"])
        if not x:
            continue
        v += otelleri(d, s, t, o) * o["sehirDegeri"]["otel"][str(s["grup"])]
        if x["sahip"] == t:
            v += o["sehirDegeri"]["semt"][str(s["grup"])] + x.get("ev", 0) * o["ev"]["deger"]
    return v + sum(o["sehirDegeri"]["simge"] for k in d["simgeler"].values() if k == t)


def bos_grup(d, grup, semtler=None):
    semtler = semtler or semtler_listesi()
    for g in range(grup, 0, -1):
        if any(s["grup"] == g and not (d["semtler"].get(s["id"]) or {}).get("sahip") for s in semtler):
            return g
    return 0


def otel_adedi(d, s, kim, hak, o=None):
    o = o or oranlar()
    x = d["semtler"].get(s["id"])
    if not x or not x["sahip"] or s["grup"] > hak["grup"]:
        return 0
    return max(0, min(hak["otel"], x["kapilan"] if x["sahip"] == kim else kapma_siniri(s, o) - x["kapilan"]))


def odul_secenekleri(d, hak, semtler=None, o=None):
    semtler, o = semtler or semtler_listesi(), o or oranlar()
    g = bos_grup(d, hak["grup"], semtler)
    oteller = []
    for s in semtler:
        adet = otel_adedi(d, s, hak["kim"], hak, o)
        if adet > 0:
            oteller.append({"id": s["id"], "adet": adet, "geri": d["semtler"][s["id"]]["sahip"] == hak["kim"]})
    return {"grup": g,
            "semtler": [s["id"] for s in semtler if s["grup"] == g and not d["semtler"].get(s["id"], {}).get("sahip")] if g else [],
            "oteller": oteller}


def duello_secenekleri(d, kim, semtler=None):
    semtler = semtler or semtler_listesi()
    sahip = lambda s: (d["semtler"].get(s["id"]) or {}).get("sahip")
    benim = [s for s in semtler if sahip(s) == kim]
    sonuc = []
    for s in semtler:
        if sahip(s) != rakip(kim):
            continue
        konabilir = [b["id"] for b in benim if b["grup"] == s["grup"]]
        if konabilir:
            sonuc.append({"istenen": s["id"], "konabilir": konabilir})
    return sonuc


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


def kart_cek(baslangic, kim, no, haric, o):
    l = [k for k in o["sansKartlari"]["kartlar"] if k["id"] not in haric]
    r = karma32("%d|%s|%d|kart" % (an(baslangic) // 1000, kim, no)) % sum(k["agirlik"] for k in l)
    for k in l:
        r -= k["agirlik"]
        if r < 0:
            return k
    return l[0]


def kart_uygula(d, k, kim, tohum, t, semtler, o):
    """Kartın etkisini duruma işler. Uygulanacak yer yoksa yerine küçük bir akçe gelir."""
    y, tur, semt = rakip(kim), k["tur"], d["semtler"]

    def sec(l, ek=""):
        return l[karma32("%s|semt%s" % (tohum, ek)) % len(l)] if l else None

    def akce(a, n, b=None):
        m = min(n, d["bakiye"][b]) if b else max(n, -d["bakiye"][a])
        d["bakiye"][a] += m
        if b:
            d["bakiye"][b] -= m
            return {"bakiye": {a: m, b: -m}}
        return {"bakiye": {a: m}}

    def yerine():
        return dict(akce(kim, o["sansKartlari"]["yerineAkce"]), yerine=True)

    def acik_otel(s, z):
        return otelleri(d, s, z, o) > sum(1 for e in d["etkiler"] if e["tur"] == "kapali" and e["semt"] == s["id"]
                                          and e["kim"] == z and e["bitis"] > t)
    if tur == "mac-kira":
        return {"kira": k["yuzde"]}
    if tur == "kira-affi":
        return {"af": True}
    if tur == "ust-grup":
        d["ekler"][kim]["ustGrup"] += 1
        return {"ek": "ustGrup"}
    if tur == "fazla-otel":
        d["ekler"][kim]["fazlaOtel"] += k["adet"]
        return {"ek": "fazlaOtel"}
    if tur == "duello-red":
        d["ekler"][kim]["duelloRed"] += 1
        return {"ek": "duelloRed"}
    if tur == "rakipten":
        return akce(kim, k["akce"], y)
    if tur == "kasadan":
        return akce(kim, k["akce"])
    if tur == "kasaya":
        return akce(kim, -k["akce"])
    if tur == "otel-kapat":
        l = []
        for z in (TARAFLAR if k["kime"] == "iki" else (y,)):
            s = sec([x for x in semtler if acik_otel(x, z)], "|" + z)
            if s:
                l.append({"semt": s["id"], "kim": z})
        if not l:
            return yerine()
        for x in l:
            d["etkiler"].append({"tur": "kapali", "semt": x["semt"], "kim": x["kim"], "yuzde": 0, "bas": t,
                                 "bitis": t + k["gun"] * GUN, "kaynak": k["id"]})
        return {"kapali": l}
    if tur == "zam":
        s = sec([x for x in semtler if semt[x["id"]]["sahip"] == kim])
        if not s:
            return yerine()
        d["etkiler"].append({"tur": "zam", "semt": s["id"], "kim": kim, "yuzde": k["yuzde"], "bas": t,
                             "bitis": t + k["gun"] * GUN, "kaynak": k["id"]})
        return {"zam": {"semt": s["id"], "yuzde": k["yuzde"]}}
    if tur == "bos-otel":
        s = sec([x for x in semtler if not semt[x["id"]]["sahip"] and x["grup"] <= k["enCokGrup"]
                 and sum((semt[x["id"]].get("bos") or {}).values()) < kapma_siniri(x, o)])
        if not s:
            return yerine()
        q = semt[s["id"]]
        q["bos"] = dict(q.get("bos") or {}, **{kim: (q.get("bos") or {}).get(kim, 0) + 1})
        return {"bos": s["id"]}
    if tur == "geri-otel":
        s = sec([x for x in semtler if semt[x["id"]]["sahip"] == kim and semt[x["id"]]["kapilan"] > 0])
        if not s:
            return yerine()
        semt[s["id"]]["kapilan"] -= 1
        return {"otel": {"semt": s["id"], "geri": True}}
    if tur == "otel-kap":
        s = sec([x for x in semtler if semt[x["id"]]["sahip"] == y and x["grup"] <= k["enCokGrup"]
                 and semt[x["id"]]["kapilan"] < kapma_siniri(x, o)])
        if not s:
            return yerine()
        semt[s["id"]]["kapilan"] += 1
        return {"otel": {"semt": s["id"], "geri": False}}
    # ev
    s = sec([x for x in semtler if semt[x["id"]]["sahip"] == kim and semt[x["id"]].get("ev", 0) + k["adet"] <= o["ev"]["semtSiniri"]])
    if not s:
        return yerine()
    semt[s["id"]]["ev"] = semt[s["id"]].get("ev", 0) + k["adet"]
    return {"ev": {"semt": s["id"], "adet": k["adet"]}}


def anlik_duello_uygun(d, a, b, o):
    if not a or not b or a["grup"] != b["grup"]:
        return False
    x, y = d["semtler"][a["id"]], d["semtler"][b["id"]]
    return x["sahip"] == "ferhat" and y["sahip"] == "volkan" and x["kapilan"] < kapma_siniri(a, o) and y["kapilan"] < kapma_siniri(b, o)


def hesapla(g, semtler=None, simgeler=None, o=None):
    """Kayıtlardan oyunun tamamını hesaplar. g = {"maclar", "seriler", "hamleler", "olaylar"?, "simdi"? (ms)}"""
    semtler = semtler or semtler_listesi()
    simgeler = simgeler or simge_listesi()
    o = o or oranlar()
    tanim = {s["id"]: s for s in semtler}
    simge_var = {s["id"] for s in simgeler}
    bas = an(o["baslangic"])
    d = {
        "semtler": {s["id"]: {"sahip": None, "kapilan": 0} for s in semtler}, "simgeler": {},
        "bakiye": {t: o["baslangicBakiyesi"] for t in TARAFLAR}, "haklar": [], "duello": None, "kilit": None,
        "olaylar": [], "reddedilen": [], "sayilanMac": 0,
        "etkiler": [], "ekler": {t: {"ustGrup": 0, "fazlaOtel": 0, "duelloRed": 0} for t in TARAFLAR},
        "baskan": None, "baskanlar": [], "an": bas,
    }
    olay = d["olaylar"].append

    maclar = []
    for m in g["maclar"]:
        a, b = taraf(m["oyuncu1"], o), taraf(m["oyuncu2"], o)
        if a and b and a != b and an(m["bitis"]) >= bas:
            maclar.append(m)
    # Aynı anda başlamış iki kayıt tek maçtır: silinmemişlerin ilk biteni sayılır
    tek = {}
    for m in maclar:
        b = an(m["baslangic"])
        if not m.get("silindi") and math.isfinite(b):
            e = tek.get(b)
            if e is None or (an(m["bitis"]), m["id"]) < (an(e["bitis"]), e["id"]):
                tek[b] = m
    maclar = [m for m in maclar if tek.get(an(m["baslangic"]), m) is m]
    mac_bul = {m["id"]: m for m in maclar}

    mac_sonu = {}
    for m in g["maclar"]:
        b, z = an(m["baslangic"]), an(m["bitis"])
        if math.isfinite(b) and math.isfinite(z):
            mac_sonu[b] = max(mac_sonu.get(b, 0), z)

    def gec_kalmis(h):
        son = mac_sonu.get(an(h.get("baslangic")))
        return son is not None and an(h.get("zaman")) > son + ILK_OYUN_PAYI

    ilk_oyun = {}
    for h in g["hamleler"]:
        if h.get("tur") == "ilk-oyun" and not gec_kalmis(h):
            b, z = an(h.get("baslangic")), an(h.get("zaman"))
            if math.isfinite(b) and math.isfinite(z):
                ilk_oyun[b] = min(ilk_oyun.get(b, z), z)

    def ilk_an(m):
        b = an(m["baslangic"])
        return ilk_oyun[b] if b in ilk_oyun else b

    def mac_ani(m):
        return max(an(m["bitis"]), ilk_oyun.get(an(m["baslangic"]), 0))

    bitiren = {}
    for s in g["seriler"]:
        a, b = taraf(s["oyuncu1"], o), taraf(s["oyuncu2"], o)
        if not a or not b or a == b:
            continue
        say = {t: 0 for t in TARAFLAR}
        liste = sorted((m for m in g["maclar"] if m.get("seriId") == s["id"] and not m.get("silindi")), key=functools.cmp_to_key(_kiyas))
        for m in liste:
            k = taraf(m["kazanan"], o)
            if not k:
                continue
            say[k] += 1
            if say[k] >= SERI_HEDEF:
                bitiren[m["id"]] = (s, k)
                break

    isler = [(mac_ani(m), 2, 0, m["id"], "mac", m) for m in maclar]
    for h in g["hamleler"]:
        z = an(h.get("zaman"))
        if not math.isfinite(z) or h.get("tur") not in _SIRA:
            d["reddedilen"].append({"id": h["id"], "neden": "gecersiz"})
            continue
        m = mac_bul.get(h["hedef"]) if h["tur"] in ("semt", "otel") and h.get("hedef") else None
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
    isler.extend((t, -1, 0, ay, "ay", ay) for t, ay in _ay_baslari(bas, d["an"]))
    isler.sort(key=lambda x: x[:4])

    dokumler = {}
    for h in g["hamleler"]:
        if h.get("tur") == "dokum" and math.isfinite(an(h.get("baslangic"))):
            dokumler.setdefault(an(h["baslangic"]), []).append(h)
    duello_maci, odul_alan = set(), set()

    def kilit_acik(t):
        if d["kilit"] and t - an(d["kilit"]["zaman"]) >= o["macKilidiSaat"] * 3_600_000_000:
            d["kilit"] = None
        return not d["kilit"]

    def duello_uygun(x):
        i, k = tanim.get(x["istenen"]), tanim.get(x["konan"])
        if not i or not k:
            return "semt-yok"
        if d["semtler"][i["id"]]["sahip"] != rakip(x["meydanOkuyan"]):
            return "rakibin-degil"
        if d["semtler"][k["id"]]["sahip"] != x["meydanOkuyan"]:
            return "senin-degil"
        return None if i["grup"] == k["grup"] else "grup-uymuyor"

    def devret(sid, yeni):
        x = d["semtler"][sid]
        if x["sahip"] != yeni:
            x["sahip"] = yeni
            x["kapilan"] = 0

    def mac_ici(m, k, t, dk):
        """Maç içi olaylar: oyun oyun kartlar, sonra o oyunun fırsatı. Maçın kira yüzdesini döndürür."""
        z, y, F = m["bitis"], rakip(k), o["firsatlar"]
        kim_no = {1: taraf(m["oyuncu1"], o), 2: taraf(m["oyuncu2"], o)}
        haklar, cekilen, skor = kart_haklari(dk["oyunlar"], o), {x: [] for x in TARAFLAR}, {x: 0 for x in TARAFLAR}
        firsatlar, yuzde, af, bas_ms = dk["firsatlar"][:F["macBasinaEnFazla"]], 100, False, an(m["baslangic"]) // 1000
        for i, oy in enumerate(dk["oyunlar"]):
            for oyuncu, oyun, neden, no in haklar:
                if oyun != i:
                    continue
                kim = kim_no[oyuncu]
                kart = kart_cek(m["baslangic"], kim, no, cekilen[kim], o)
                cekilen[kim].append(kart["id"])
                etki = kart_uygula(d, kart, kim, "%d|%s|%d" % (bas_ms, kim, no), t, semtler, o)
                if "kira" in etki:
                    yuzde = yuzde * etki["kira"] // 100
                if etki.get("af") and kim == y:
                    af = True
                olay({"tur": "kart", "zaman": z, "macId": m["id"], "kim": kim, "kart": kart["id"], "neden": neden, "oyun": i + 1, "etki": etki})
            kazanan, a, b = kim_no[oy["kazanan"]], skor["ferhat"], skor["volkan"]
            for tur in ("duello", "kira"):
                x = next((q for q in firsatlar if q["o"] == i and q["t"] == tur), None)
                if not x:
                    continue
                if tur == "duello":
                    if a != b or a not in F["duelloSkorlari"] or not anlik_duello_uygun(d, tanim.get(x["a"]), tanim.get(x["b"]), o):
                        continue
                    alinan, korunan = (x["b"], x["a"]) if kazanan == "ferhat" else (x["a"], x["b"])
                    d["semtler"][alinan]["kapilan"] += 1
                    olay({"tur": "anlik-duello", "zaman": z, "macId": m["id"], "kazanan": kazanan, "oyun": i + 1, "alinan": alinan, "korunan": korunan})
                else:
                    if abs(a - b) < F["kiraFarki"]:
                        continue
                    geride = "ferhat" if a < b else "volkan"
                    tuttu = kazanan == geride
                    if geride == y:
                        yuzde = yuzde * (F["kiraKazanirsa"] if tuttu else F["kiraKaybederse"]) // 100
                    olay({"tur": "kira-riski", "zaman": z, "macId": m["id"], "kim": geride, "oyun": i + 1, "tuttu": tuttu})
            skor[kazanan] += 1
        return 0 if af else min(yuzde, o["macKiraTavani"])

    def izleyici_evi(m, k, n):
        adet = o["ev"]["izleyici"]
        l = [s for s in semtler if d["semtler"][s["id"]]["sahip"] == k and d["semtler"][s["id"]].get("ev", 0) + adet <= o["ev"]["semtSiniri"]]
        if n < 1 or not l:
            return
        s = l[karma32("%d|%s|ev" % (an(m["baslangic"]) // 1000, k)) % len(l)]
        d["semtler"][s["id"]]["ev"] = d["semtler"][s["id"]].get("ev", 0) + adet
        olay({"tur": "ev", "zaman": m["bitis"], "macId": m["id"], "kim": k, "semt": s["id"], "adet": adet})

    def ay_sonu(t, ay):
        if not d["sayilanMac"]:
            return
        f, v, onceki = sehir_degeri(d, "ferhat", semtler, o), sehir_degeri(d, "volkan", semtler, o), d["baskan"]
        d["baskan"] = "ferhat" if f > v else "volkan" if v > f else onceki
        d["baskanlar"].append({"ay": ay, "kim": d["baskan"], "deger": {"ferhat": f, "volkan": v}})
        olay({"tur": "baskan", "zaman": _iso(t), "ay": ay, "kim": d["baskan"], "onceki": onceki, "deger": {"ferhat": f, "volkan": v}})

    son_buyuk, kucuk_gun = [-math.inf], {}

    def olay_isle(x, t):
        O, l = o["olaylar"], []
        for s in x.get("semtler") or []:
            if s in tanim and s not in l:
                l.append(s)
        if x.get("tur") not in SEHIR_OLAY_TURLERI or not _tam(x.get("yuzde"), O["enAz"], O["enCok"]) or not 1 <= len(l) <= O["semtSiniri"]:
            return
        boy = "buyuk" if x.get("boy") == "buyuk" else "kucuk"
        if boy == "buyuk":
            if t - son_buyuk[0] < O["buyukAraGun"] * GUN:
                return
            son_buyuk[0] = t
        else:
            gun = (t + IST) // GUN
            if kucuk_gun.get(gun, 0) >= O["kucukGunde"]:
                return
            kucuk_gun[gun] = kucuk_gun.get(gun, 0) + 1
        for s in l:
            d["etkiler"].append({"tur": "olay", "semt": s, "kim": None, "yuzde": int(x["yuzde"]), "bas": t,
                                 "bitis": t + O["sureGun"] * GUN, "kaynak": "olay-%s" % x["id"]})
        olay({"tur": "sehir-olayi", "zaman": x["zaman"], "olayId": x["id"], "boy": boy, "cesit": x["tur"], "semtler": l, "yuzde": int(x["yuzde"])})

    def mac_isle(m, t):
        z = m["bitis"]
        du = d["duello"] if d["duello"] and an(d["duello"]["zaman"]) < ilk_an(m) else None
        d["kilit"] = None
        if m.get("silindi"):
            if du:
                d["duello"] = None
                olay({"tur": "duello-dustu", "zaman": z, "neden": "mac-silindi"})
            return
        k = taraf(m["kazanan"], o)
        if not k:
            return
        y, fark, a1 = rakip(k), abs(m["skor1"] - m["skor2"]), taraf(m["oyuncu1"], o) == k
        d["sayilanMac"] += 1
        d["etkiler"] = [e for e in d["etkiler"] if e["bitis"] > t]
        dk = mac_dokumu(m, dokumler.get(an(m["baslangic"]), []))
        yuzde = mac_ici(m, k, t, dk) if dk else 100
        hak_kira = kira_toplami(d, k, semtler, o, t) * yuzde // 100
        kira = min(hak_kira, d["bakiye"][y])
        d["bakiye"][y] -= kira
        d["bakiye"][k] += kira
        vergi = None
        if d["baskan"]:
            bsk, r = d["baskan"], rakip(d["baskan"])
            n = min(kira * o["baskanlik"]["vergi"] // 100, d["bakiye"][r])
            d["bakiye"][r] -= n
            d["bakiye"][bsk] += n
            vergi = {"kim": bsk, "tutar": n}
        olay({"tur": "mac", "zaman": z, "macId": m["id"], "kazanan": k,
              "skor": [m["skor1"], m["skor2"]] if a1 else [m["skor2"], m["skor1"]], "kira": kira, "hakKira": hak_kira,
              "yuzde": yuzde, "vergi": vergi})
        duello_oldu = False
        if du:
            d["duello"] = None
            if duello_uygun(du):
                olay({"tur": "duello-dustu", "zaman": z, "neden": "uygun-degil"})
            else:
                duello_oldu = True
                duello_maci.add(m["id"])
                degisen = du["istenen"] if k == du["meydanOkuyan"] else du["konan"]
                devret(du["istenen"], k)
                devret(du["konan"], k)
                olay({"tur": "duello", "zaman": z, "macId": m["id"], "kazanan": k, "meydanOkuyan": du["meydanOkuyan"],
                      "istenen": du["istenen"], "konan": du["konan"], "degisen": degisen})
        if not duello_oldu:
            e = d["ekler"][k]
            ust = 1 if e["ustGrup"] > 0 else 0
            e["ustGrup"] -= ust          # karttan gelen "bir üst grup" ve fazla otel ilk ödülde kullanılır
            d["haklar"].append({"tur": "odul", "macId": m["id"], "kim": k, "fark": fark,
                                "grup": min(5, o["farkGrubu"].get(str(fark), 1) + ust),
                                "otel": o["farkOtel"].get(str(fark), 1) + e["fazlaOtel"], "zaman": z})
            e["fazlaOtel"] = 0
        b = bitiren.get(m["id"])
        if b:
            d["haklar"].append({"tur": "simge", "seriId": b[0]["id"], "seriNo": b[0]["no"], "kim": b[1], "zaman": z})
        if dk:
            izleyici_evi(m, k, dk["izleyici"][k])

    def hamle_isle(h, t):
        tur, kim = h["tur"], h.get("kim")
        if tur == "kart":
            return "kapali"              # kartlar maçın dökümünden hesaplanır, elle seçilmez
        if tur == "dokum":
            return None if math.isfinite(an(h.get("baslangic"))) and dokum_ac(h.get("veri")) else "dokum-bozuk"
        if tur == "ilk-oyun":
            if not math.isfinite(an(h.get("baslangic"))) or gec_kalmis(h):
                return "gecersiz"
            d["kilit"] = {"baslangic": h["baslangic"], "zaman": h["zaman"]}  # en son başlayan maç geçerli
            return None
        if tur == "mac-birakildi":
            if d["kilit"] and an(d["kilit"]["baslangic"]) == an(h.get("baslangic")):
                d["kilit"] = None
            return None
        if tur in ("duello", "duello-geri", "duello-red"):
            if not kilit_acik(t):
                return "mac-basladi"
            acik = d["duello"]
            if tur == "duello-red":
                if not acik or acik["meydanOkuyan"] == kim:
                    return "duello-yok"
                if d["ekler"][kim]["duelloRed"] < 1:
                    return "kart-yok"
                d["ekler"][kim]["duelloRed"] -= 1
                d["duello"] = None
                olay({"tur": "duello-red", "zaman": h["zaman"], "kim": kim, "istenen": acik["istenen"], "konan": acik["konan"]})
                return None
            if tur == "duello-geri":
                if not acik or acik["meydanOkuyan"] != kim:
                    return "duello-yok"
                d["duello"] = None
                olay({"tur": "duello-geri", "zaman": h["zaman"], "kim": kim})
                return None
            if acik and acik["meydanOkuyan"] != kim and not duello_uygun(acik):
                return "duello-var"
            x = {"hamleId": h["id"], "meydanOkuyan": kim, "istenen": h.get("semt") if h.get("semt") is not None else "",
                 "konan": h.get("konan") if h.get("konan") is not None else "", "zaman": h["zaman"]}
            n = duello_uygun(x)
            if n:
                return n
            d["duello"] = x
            olay({"tur": "duello-ilan", "zaman": h["zaman"], "kim": kim, "istenen": x["istenen"], "konan": x["konan"]})
            return None
        hedef, secilen = h.get("hedef"), h.get("semt")
        if tur == "simge":
            i = next((i for i, x in enumerate(d["haklar"]) if x["tur"] == "simge" and x["seriId"] == hedef), -1)
            if i < 0:
                if any(x["tur"] == "simge" and x["seriId"] == hedef for x in d["olaylar"]):
                    return "simge-alinmis"
                if not any(s["id"] == hedef for s in g["seriler"]):
                    return "gecersiz"
                if any(seri["id"] == hedef and mid not in mac_bul for mid, (seri, _) in bitiren.items()):
                    return "mac-yok"
                return "seri-bitmedi"
            if d["haklar"][i]["kim"] != kim:
                return "kazanan-degil"
            if not secilen or secilen not in simge_var:
                return "simge-yok"
            if d["simgeler"].get(secilen):
                return "simge-alinmis"
            d["simgeler"][secilen] = kim
            del d["haklar"][i]
            olay({"tur": "simge", "zaman": h["zaman"], "seriId": hedef, "kim": kim, "simge": secilen})
            return None
        m = mac_bul.get(hedef) if hedef else None
        if not m:
            return "mac-yok"
        if m.get("silindi"):
            return "mac-silinmis"
        if m["id"] in duello_maci:
            return "duello-maci"
        if m["id"] in odul_alan:
            return "odul-alinmis"
        i = next((i for i, x in enumerate(d["haklar"]) if x["tur"] == "odul" and x["macId"] == m["id"]), -1)
        if i < 0:
            return "mac-yok"
        hak = d["haklar"][i]
        if hak["kim"] != kim:
            return "kazanan-degil"
        s = tanim.get(secilen) if secilen else None
        if not s:
            return "semt-yok"
        x = d["semtler"][s["id"]]
        if tur == "semt":
            if x["sahip"]:
                return "semt-dolu"
            if s["grup"] != bos_grup(d, hak["grup"], semtler):
                return "grup-uymuyor"
            x["sahip"] = kim
            x["kapilan"] = (x.pop("bos", None) or {}).get(rakip(kim), 0)   # boş semtte rakibin aldığı oteller onda kalır
            olay({"tur": "semt", "zaman": h["zaman"], "macId": m["id"], "kim": kim, "semt": s["id"]})
        else:
            if not x["sahip"]:
                return "rakibin-degil"
            if s["grup"] > hak["grup"]:
                return "grup-uymuyor"
            n = otel_adedi(d, s, kim, hak, o)
            if not n:
                return "otel-kalmadi"
            geri = x["sahip"] == kim
            x["kapilan"] += -n if geri else n
            olay({"tur": "otel", "zaman": h["zaman"], "macId": m["id"], "kim": kim, "semt": s["id"], "adet": n, "geri": geri})
        odul_alan.add(m["id"])
        del d["haklar"][i]
        return None

    for t, _, _, _, cesit, x in isler:
        if cesit == "mac":
            mac_isle(x, t)
        elif cesit == "ay":
            ay_sonu(t, x)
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
