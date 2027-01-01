"""Anlık kanal: ortak alanın Realtime'ını dinleyen TEK bağlantı (ortak-gezegen deposu, yayin/istanbul-11.sql).

Ok düşünce veritabanı yalnız değişen alanları "istanbul" adlı özel kanala yollar; bu dosya onu alır, ortak_alan.py ve izle_sunucu.py
bellekteki maça işler. Böylece panel aynı şeyi saniyede bir sormaz.

- Tarayıcı bu kanala bağlanmaz ve adını bilmez; kanalı yalnız iki tarafın hesabı dinleyebilir (veritabanındaki RLS kuralı), yazma izni yoktur.
- Yalnız gerektiğinde açıktır: BOSTA saniyedir kimse bir şey sormadıysa kapanır (gece boyu açık hat durmaz).
- Kopunca `bagli` False olur: soranlar yedek yola (sorarak okuma) döner. Yeniden bağlanma aralığı giderek uzar.
- Kanala ancak gerçekten haber geldiği görülünce güvenilir: katılınca ve uzun sessizlikte veritabanından "ses ver" istenir (ses). Gelmezse
  kanal kapalı sayılır. Ayrıca sorunca çıkan ama haberi gelmemiş değişiklikler sayılır (kacti).
Yalnız standart kütüphane. Anahtar ve oturum hiçbir yere yazılmaz.
"""
import base64
import hashlib
import json
import os
import select
import socket
import ssl
import struct
import threading
import time
import urllib.parse

KANAL = "istanbul"
BOSTA, NABIZ, SESSIZ = 90, 25, 65          # sn: kimse sormuyorsa kapan · canlı tutma · bu kadar hiçbir şey gelmediyse hat ölü
ARA_ILK, ARA_SON = 2, 120                  # sn: yeniden bağlanma aralığı
GUVENSIZ = 300                             # sn: haber kaçıran kanal bu kadar yok sayılır
SES_ARA, SES_BEKLE = 120, 10               # sn: bu kadar haber gelmediyse ses istenir · istenen ses en geç bu kadarda gelmeli (yarısında bir kez daha istenir)
ILETI_AZAMI = 512 * 1024


class _Ws:
    """Küçük WebSocket istemcisi (RFC 6455): yalnız metin iletisi, ping ve kapanış."""

    def __init__(self, adres, tls, sure=8):
        p = urllib.parse.urlsplit(adres)
        guvenli = p.scheme == "https"
        s = socket.create_connection((p.hostname, p.port or (443 if guvenli else 80)), timeout=sure)
        try:
            self.s = tls().wrap_socket(s, server_hostname=p.hostname) if guvenli else s
            anahtar = base64.b64encode(os.urandom(16)).decode()
            self.s.sendall(("GET %s?%s HTTP/1.1\r\nHost: %s\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: %s\r\n"
                            "Sec-WebSocket-Version: 13\r\n\r\n" % (p.path, p.query, p.netloc, anahtar)).encode())
            bas = b""
            while b"\r\n\r\n" not in bas:
                x = self.s.recv(4096)
                if not x or len(bas) > 16384:
                    raise OSError("el sıkışma")
                bas += x
            bas, self.tampon = bas.split(b"\r\n\r\n", 1)
            beklenen = base64.b64encode(hashlib.sha1((anahtar + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").encode()).digest())
            if b" 101 " not in bas.split(b"\r\n", 1)[0] + b" " or beklenen not in bas:
                raise OSError("el sıkışma")
        except BaseException:
            s.close()
            raise
        self.parca = b""

    def yolla(self, veri, tur=1):
        m, n = os.urandom(4), len(veri)
        bas = bytes([0x80 | tur]) + (bytes([0x80 | n]) if n < 126 else struct.pack("!BH", 0xFE, n) if n < 65536 else struct.pack("!BQ", 0xFF, n))
        self.s.sendall(bas + m + bytes(c ^ m[i & 3] for i, c in enumerate(veri)))

    def _cerceve(self):
        """Tamponda tam bir çerçeve varsa (son mu, tür, gövde); yoksa None."""
        b = self.tampon
        if len(b) < 2:
            return None
        n, o = b[1] & 127, 2
        if n > 125:
            k = 2 if n == 126 else 8
            if len(b) < 2 + k:
                return None
            n, o = int.from_bytes(b[2:2 + k], "big"), 2 + k
        if b[1] & 128 or n > ILETI_AZAMI:
            raise OSError("çerçeve")
        if len(b) < o + n:
            return None
        self.tampon = b[o + n:]
        return bool(b[0] & 128), b[0] & 15, b[o:o + n]

    def al(self, sure):
        """Sıradaki metin iletisi; süre dolduysa None. Hat kapandıysa OSError."""
        while True:
            c = self._cerceve()
            if c is None:
                bekleyen = getattr(self.s, "pending", None)
                if not (bekleyen and bekleyen()) and not select.select([self.s], [], [], sure)[0]:
                    return None
                try:
                    x = self.s.recv(65536)
                except (socket.timeout, ssl.SSLWantReadError):      # TLS'in kendi kaydı geldi, ileti yok
                    return None
                if not x:
                    raise OSError("kapandı")
                self.tampon += x
                continue
            son, tur, g = c
            if tur == 8:
                raise OSError("kapandı")
            if tur == 9:
                self.yolla(g, 10)
            elif tur in (0, 1):
                self.parca += g
                if len(self.parca) > ILETI_AZAMI:
                    raise OSError("ileti")
                if son:
                    g, self.parca = self.parca, b""
                    return g

    def kapat(self):
        try:
            self.s.settimeout(1)
            self.yolla(struct.pack("!H", 1000), 8)
        except OSError:
            pass
        try:
            self.s.close()
        except OSError:
            pass


class Anlik:
    def __init__(self, ayar, token, olay, basladi, tls, ses):
        """ayar() → {"url", "anahtar"} ya da None · token() → oturum · olay(p): gelen haber · basladi(): kanal yeni açıldı, eldekiler eski olabilir · ses(): veritabanı kanala bir deneme haberi yollasın"""
        self.ayar, self.token, self.olay, self.basladi, self.tls, self.ses = ayar, token, olay, basladi, tls, ses
        self.kilit, self.acik, self.calisiyor = threading.Lock(), False, False
        self.istek, self.ara, self.sonraki, self.kacan, self.guvensiz = -1e9, ARA_ILK, 0.0, 0, 0.0
        self.acilis = 1e18                          # kanalın son açıldığı an
        self.sayi = {"haber": 0, "bayt": 0, "baglanma": 0}

    @property
    def bagli(self):
        return self.acik and time.monotonic() >= self.guvensiz

    def gerek(self):
        """Birileri ortak alana bakıyor: kanal açık değilse arka planda açılır. Hiç beklemez."""
        t = time.monotonic()
        self.istek = t
        if self.calisiyor or t < self.sonraki or t < self.guvensiz:
            return
        with self.kilit:
            if self.calisiyor:
                return
            self.calisiyor = True
        threading.Thread(target=self._don, daemon=True).start()

    def kacti(self):
        """Sorunca çıkan değişiklik haber verilmemişti. Üst üste iki kez olursa kanala bir süre güvenilmez."""
        self.kacan += 1
        if self.kacan >= 2:
            self.guvensiz, self.kacan = time.monotonic() + GUVENSIZ, 0

    def _don(self):
        ws, oldu, katildi = None, False, None
        try:
            a, jeton = self.ayar(), self.token()
            ws = _Ws(a["url"] + "/realtime/v1/websocket?" + urllib.parse.urlencode({"apikey": a["anahtar"], "vsn": "1.0.0"}), self.tls)
            konu = "realtime:" + KANAL

            def de(k, olay, yuk, ref):
                ws.yolla(json.dumps({"topic": k, "event": olay, "payload": yuk, "ref": ref, "join_ref": "1"}).encode())
            de(konu, "phx_join", {"config": {"broadcast": {"ack": False, "self": False}, "presence": {"enabled": False, "key": ""},
                                             "postgres_changes": [], "private": True}, "access_token": jeton}, "1")
            no, nabiz, son = 1, time.monotonic(), time.monotonic()
            haber, istendi, kez = nabiz, None, 0      # son haberin anı · sesin istendiği an · kaç kez istendi
            while True:
                t = time.monotonic()
                if t - self.istek > BOSTA:
                    oldu = True                      # kimse bakmıyor: kendi isteğiyle kapandı, sorun yok
                    return
                if t - son > SESSIZ or t < self.guvensiz or (katildi is None and t - nabiz > 10):
                    return
                if istendi and t - istendi > SES_BEKLE:
                    return                           # katıldık ama haber gelmiyor
                if katildi and (istendi and kez == 1 and t - istendi > SES_BEKLE / 2 or not istendi and t - haber > SES_ARA):
                    istendi, kez = istendi or t, kez + 1
                    self.ses()
                if t - nabiz >= NABIZ:
                    no, nabiz = no + 1, t
                    de("phoenix", "heartbeat", {}, str(no))
                    yeni = self.token()
                    if yeni != jeton:                # oturum yenilendi: kanal kapanmadan bildirilir
                        jeton = yeni
                        de(konu, "access_token", {"access_token": jeton}, str(no) + "a")
                ham = ws.al(1 if istendi else 5)
                if ham is None:
                    continue
                son = time.monotonic()
                self.sayi["bayt"] += len(ham)
                v = json.loads(ham.decode("utf-8"))
                if not isinstance(v, dict) or v.get("topic") != konu:
                    continue
                olay, yuk = v.get("event"), v.get("payload") if isinstance(v.get("payload"), dict) else {}
                if olay == "phx_reply" and v.get("ref") == "1":
                    if yuk.get("status") != "ok":
                        return                       # izin yok ya da kanal kapalı: aralık uzayarak yeniden denenir
                    katildi = istendi = time.monotonic()
                    kez = 1
                    self.ses()
                elif olay == "broadcast" and isinstance(yuk.get("payload"), dict):
                    self.sayi["haber"] += 1
                    self.kacan, haber, istendi, kez = 0, time.monotonic(), None, 0
                    if not self.acik:                # ilk haber geldi: artık güvenilir
                        self.acilis, self.acik = haber, True
                        self.sayi["baglanma"] += 1
                        self.basladi()
                    self.olay(yuk["payload"])
                elif olay in ("phx_close", "phx_error") or (olay == "system" and yuk.get("status") == "error"):
                    return
        except Exception:                            # ayrıntı yazılmaz: içinde adres ve anahtar olabilir
            pass
        finally:
            if ws:
                ws.kapat()
            t = time.monotonic()
            self.sonraki = t + (0 if oldu else self.ara)
            self.ara = ARA_ILK if oldu or (self.acik and t - self.acilis > 60) else min(ARA_SON, self.ara * 2)      # açılır açılmaz kapanan kanal da seyrekleşir
            self.acik = self.calisiyor = False


def uygula(eski, p):
    """Veritabanının yolladığı farkı (ortak_istanbul_fark) işler: yeni nesne; uymuyorsa None (o zaman baştan okunur)."""
    if not isinstance(eski, dict) or not isinstance(p.get("d"), dict):
        return None
    y = dict(eski, **p["d"])
    for k in p.get("x") or ():
        y.pop(k, None)
    for k, v in (p.get("a") or {}).items():
        if not isinstance(eski.get(k), list) or not isinstance(v, list) or len(v) != 2 or len(eski[k]) != v[0] or not isinstance(v[1], list):
            return None
        y[k] = eski[k] + v[1]
    return y
