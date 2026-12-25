"""50 izleyicide /izle yükü: gerçek panel sunucusu, 30 ms gecikmeli sahte veritabanı, mesajlı ve mesajsız.   python3 -B inceleme/yuk-mesaj.py <panel klasörü> [izleyici] [saniye]"""
import contextlib, http.client, io, json, os, secrets, statistics, sys, threading, time
sys.dont_write_bytecode = True
os.environ.update(PANEL_EPOSTA="a@b.c", PANEL_SIFRE="x", OTURUM_ANAHTARI="sinama", AJAN_ANAHTARI_OZETI="x")
sys.path.insert(0, sys.argv[1]); os.chdir(sys.argv[1])
import app, izle_sunucu as I  # noqa: E402,E401
N, SN = int(sys.argv[2]) if len(sys.argv) > 2 else 50, int(sys.argv[3]) if len(sys.argv) > 3 else 25
kod = lambda: secrets.token_urlsafe(16)


def kos(mesajli):
    K, say, mes, kilit, no = kod(), {"bak": 0, "mesaj": 0, "nabiz": 0}, [], threading.Lock(), [0]
    def bak(k, b):
        time.sleep(.03); say["bak"] += 1; t = time.time()
        v = {"surum": int(t / 12), "yayin": {"s": 1, "e": [60] * 120, "sahip": "." * 257}, "kilit": False, "bitti": False, "kapanir": 5, "sayi": {"ferhat": 25, "volkan": 25}, "adlar": None, "ben": None}
        if mesajli:
            v["mesaj"] = {"kapali": False, "l": [dict(m, yas=int((t - z) * 1000)) for z, m in mes[-20:] if t - z < 15]}
        return v
    def mesaj(k, b, y):
        time.sleep(.03); say["mesaj"] += 1
        with kilit:
            no[0] += 1; mes.append((time.time(), {"no": no[0], "ad": "Ada", "t": "ferhat", "y": y}))
        return {"ok": True}
    def nabiz(k, g, c):
        time.sleep(.03); say["nabiz"] += 1; return True
    app.IZLE = I.IzleSunucu(bak, lambda *a: {"ok": True}, os.path.join(app.STATIK, "izle"), nabiz=nabiz, mesaj=mesaj)
    s = app.Sunucu(("127.0.0.1", 0), app.Panel); s.daemon_threads = True; threading.Thread(target=s.serve_forever, daemon=True).start(); port = s.server_address[1]
    sure, boy, kotu, gor, bitis = [], [], [], [], time.time() + SN
    def izleyici(i):
        b, sn, m, sonra = kod(), 0, 0, time.time() + 3 + i % 8; time.sleep(i * .05)
        def iste(yol, v):
            t = time.perf_counter(); c = http.client.HTTPConnection("127.0.0.1", port, timeout=15); c.request("POST", yol, json.dumps(v), {"Content-Type": "application/json", "X-Forwarded-For": "10.0.0.%d" % i}); y = c.getresponse(); h = y.read(); c.close()
            sure.append((time.perf_counter() - t) * 1000); boy.append(len(h)); y.status == 200 or kotu.append(y.status); return json.loads(h)
        while time.time() < bitis:
            c = iste("/izle/bak", {"k": K, "b": b, "s": sn, "m": m}); sn = c.get("surum", sn)
            for x in c.get("mesaj", {}).get("l", []):
                m = max(m, x["no"]); gor.append(x["yas"])
            if mesajli and i % 5 == 0 and time.time() > sonra:
                iste("/izle/mesaj", {"k": K, "b": b, "y": "Haydi Ferhat"}); sonra = time.time() + 8.5
            time.sleep(max(1600, c.get("ara", 0)) / 1000)
    cpu = time.process_time(); l = [threading.Thread(target=izleyici, args=(i,)) for i in range(N)]
    [t.start() for t in l]; [t.join() for t in l]; cpu = time.process_time() - cpu; s.shutdown(); sure.sort()
    return "%s: %d istek, orta %.0f ms, %%95 %.0f ms, en uzun %.0f ms; ortalama cevap %d bayt; veritabanı sorusu saniyede %.1f; işlemci %%%.1f (istemciler dahil); hata %d%s" % (
        "mesajlı " if mesajli else "mesajsız", len(sure), statistics.median(sure), sure[int(len(sure) * .95)], sure[-1], statistics.mean(boy), sum(say.values()) / SN, 100 * cpu / SN, len(kotu), "; mesaj %d, izleyiciye ulaşma yaşı orta %.1f sn" % (say["mesaj"], statistics.median(gor) / 1000) if gor else "")


print("%d izleyici, %d saniye" % (N, SN), flush=True)
for m in (False, True):
    with contextlib.redirect_stdout(io.StringIO()):
        r = kos(m)
    print(r, flush=True)
