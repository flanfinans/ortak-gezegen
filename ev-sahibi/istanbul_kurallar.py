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
    "kapali": "Bu özellik henüz kapalı.", "gecersiz": "İstek geçersiz.",
}

_SIRA = {"ilk-oyun": 0, "mac-birakildi": 0, "duello": 1, "duello-geri": 1, "semt": 3, "otel": 3, "simge": 3, "kart": 3}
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


def kira_toplami(d, t, semtler=None, o=None):
    semtler, o = semtler or semtler_listesi(), o or oranlar()
    k = 0
    for s in semtler:
        x = d["semtler"].get(s["id"])
        if not x or not x["sahip"]:
            continue
        k += (otel_sayisi(s, o) - x["kapilan"] if x["sahip"] == t else x["kapilan"]) * otel_kirasi(s, o)
    return k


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


def hesapla(g, semtler=None, simgeler=None, o=None):
    """Kayıtlardan oyunun tamamını hesaplar. g = {"maclar": [...], "seriler": [...], "hamleler": [...]}"""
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
    }
    olay = d["olaylar"].append

    maclar = []
    for m in g["maclar"]:
        a, b = taraf(m["oyuncu1"], o), taraf(m["oyuncu2"], o)
        if a and b and a != b and an(m["bitis"]) >= bas:
            maclar.append(m)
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

    isler = [(mac_ani(m), 2, 0, m["id"], m, None) for m in maclar]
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
        isler.append((t, _SIRA[h["tur"]], h["id"], str(h["id"]), None, h))
    isler.sort(key=lambda x: x[:4])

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

    def mac_isle(m):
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
        hak_kira = kira_toplami(d, k, semtler, o)
        kira = min(hak_kira, d["bakiye"][y])
        d["bakiye"][y] -= kira
        d["bakiye"][k] += kira
        olay({"tur": "mac", "zaman": z, "macId": m["id"], "kazanan": k,
              "skor": [m["skor1"], m["skor2"]] if a1 else [m["skor2"], m["skor1"]], "kira": kira, "hakKira": hak_kira})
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
            d["haklar"].append({"tur": "odul", "macId": m["id"], "kim": k, "fark": fark,
                                "grup": o["farkGrubu"].get(str(fark), 1), "otel": o["farkOtel"].get(str(fark), 1), "zaman": z})
        b = bitiren.get(m["id"])
        if b:
            d["haklar"].append({"tur": "simge", "seriId": b[0]["id"], "seriNo": b[0]["no"], "kim": b[1], "zaman": z})

    def hamle_isle(h, t):
        tur, kim = h["tur"], h.get("kim")
        if tur == "kart":
            return "kapali"
        if tur == "ilk-oyun":
            if not math.isfinite(an(h.get("baslangic"))) or gec_kalmis(h):
                return "gecersiz"
            d["kilit"] = {"baslangic": h["baslangic"], "zaman": h["zaman"]}  # en son başlayan maç geçerli
            return None
        if tur == "mac-birakildi":
            if d["kilit"] and an(d["kilit"]["baslangic"]) == an(h.get("baslangic")):
                d["kilit"] = None
            return None
        if tur in ("duello", "duello-geri"):
            if not kilit_acik(t):
                return "mac-basladi"
            acik = d["duello"]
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
            x["kapilan"] = 0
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

    for t, _, _, _, m, h in isler:
        if m is not None:
            mac_isle(m)
        else:
            n = hamle_isle(h, t)
            if n:
                d["reddedilen"].append({"id": h["id"], "neden": n})
    return d


def hamle_dene(g, h, semtler=None, simgeler=None, o=None):
    """Yeni hamle (id'siz) şu anki kayıtlara eklenirse geçerli mi? None: geçerli; değilse nedeni (RED_METNI anahtarı)."""
    kimlik = max((x["id"] for x in g["hamleler"]), default=0) + 1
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
