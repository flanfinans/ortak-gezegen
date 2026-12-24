"""
Ekrandan okumanın rakam tanıyıcısını eğitir (ev-sahibi/ekran-oku.ts içindeki AGIRLIK). Yalnız bu Mac'in yazı tipleriyle
çizilmiş uydurma rakamlar kullanılır; gerçek ekran görüntüsü eğitime girmez. Ağ: 20x20 → 64 → 16 sınıf, 8 bit ağırlık.
  PYTHONPATH=../araclar/python-paketler python3 -B scripts/rakam-egit.py <çıktı.json> [örnek sayısı] [tur]
"""
import base64, glob, io, json, os, sys
import numpy as np

np.seterr(all="ignore")  # Accelerate'in asılsız matmul uyarıları
from PIL import Image, ImageDraw, ImageFilter, ImageFont

SINIF = "0123456789STDMB?"
COP = list("AEFGHKLNPRUVXYacegnrtu%/&#") + ["-", "10", "50", "01", "26", "44"]
ADLAR = ("HelveticaNeue", "Helvetica", "Arial", "Avenir", "Futura", "GillSans", "Verdana", "Trebuchet", "Tahoma", "SFNS", "SFCompact", "DIN", "Geneva", "LucidaGrande", "Impact", "PTSans", "Microsoft Sans", "AppleSDGothic", "ヒラギノ角ゴシック", "Kohinoor", "Optima", "Charter", "Noteworthy_", "Rockwell", "Galvji", "Mukta", "Rubik", "Lato", "Montserrat", "Inter", "Roboto", "OpenSans", "Poppins", "Oswald", "Bebas", "Manrope")
AT = ("Mono", "Italic", "Symbol", "Emoji", "Condensed Black_", "SFNSItalic", "Hebrew_")
R = np.random.default_rng(7)


def yazilar():
    l = []
    for k in ("/System/Library/Fonts", "/System/Library/Fonts/Supplemental", "/Library/Fonts", os.path.expanduser("~/Library/Fonts")):
        for y in sorted(glob.glob(k + "/*.tt[fc]") + glob.glob(k + "/*.otf")):
            ad = os.path.basename(y)
            if not any(a.lower().replace(" ", "") in ad.lower().replace(" ", "") for a in ADLAR) or any(a in ad for a in AT):
                continue
            for i in range(24):
                try:
                    f = ImageFont.truetype(y, 64, index=i)
                except Exception:
                    break
                if "Italic" in (f.getname()[1] or "") or "Oblique" in (f.getname()[1] or ""):
                    continue
                yok = bytes(f.getmask("\uffff"))
                if any(bytes(f.getmask(c)) == yok for c in SINIF[:15]):  # harfi olmayan yazı boş kutu çizer
                    continue
                try:
                    ek = f.get_variation_axes()
                except Exception:
                    ek = None
                if ek:
                    for w in (400, 500, 600, 700, 800, 900):
                        l.append((y, i, [w if "eight" in str(a.get("name")) else a["default"] for a in ek], f"{f.getname()}{w}"))
                else:
                    l.append((y, i, None, str(f.getname())))
    return l


def kes(g, izin):
    """ev-sahibi/ekran-oku.ts → glifAl ile aynı: 0.5 eşiğiyle kutu, yükseklik 20'ye, en oranı korunur, ortalanır (alan ortalaması)"""
    m = (g > 0.5) & izin  # okuyucu bağlı parçayla çalışır: uzaktaki zemin gürültüsü kutuya girmez
    if not m.any():
        return None
    ys, xs = np.where(m.any(1))[0], np.where(m.any(0))[0]
    y0, y1, x0, x1 = ys[0], ys[-1] + 1, xs[0], xs[-1] + 1
    h, w = y1 - y0, x1 - x0
    if h < 6:
        return None
    s = h / 20.0
    w2 = w / s
    if w2 > 20:
        s = w / 20.0
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    ox, oy = cx - 10 * s, cy - 10 * s
    # 3x3 alt örnek, çift doğrusal
    a = (np.arange(60) + 0.5) / 3 * s
    X, Y = np.clip(ox + a - 0.5, 0, g.shape[1] - 1.001), np.clip(oy + a - 0.5, 0, g.shape[0] - 1.001)
    xi, yi = X.astype(int), Y.astype(int)
    fx, fy = X - xi, Y - yi
    A = g[yi][:, xi] * (1 - fx) + g[yi][:, xi + 1] * fx
    B = g[yi + 1][:, xi] * (1 - fx) + g[yi + 1][:, xi + 1] * fx
    v = A * (1 - fy)[:, None] + B * fy[:, None]
    dx, dy = (ox + a), (oy + a)
    v = v * ((dx >= x0 - 0.5) & (dx <= x1 + 0.5))[None, :] * ((dy >= y0 - 0.5) & (dy <= y1 + 0.5))[:, None]
    return v.reshape(20, 3, 20, 3).mean((1, 3))


ONB = {}


def ciz(font, metin):
    """Bir glifin 0-1 ön plan görüntüsü: küçük boyda çizilmiş, bulanık, sıkıştırılmış"""
    boy = int(np.exp(R.uniform(np.log(13), np.log(80))))
    k = (font[3], boy)
    if k not in ONB:
        f = ImageFont.truetype(font[0], boy * 2, index=font[1])
        if font[2]:
            f.set_variation_by_axes(font[2])
        ONB[k] = f
        if len(ONB) > 4000:
            ONB.pop(next(iter(ONB)))
    f = ONB[k]
    x0, y0, x1, y1 = f.getbbox(metin)
    if x1 - x0 < 2 or y1 - y0 < 4:
        return None
    p = 14
    im = Image.new("L", (x1 - x0 + 2 * p + 2, y1 - y0 + 2 * p + 2), 0)
    ImageDraw.Draw(im).text((p - x0 + int(R.integers(0, 2)), p - y0 + int(R.integers(0, 2))), metin, font=f, fill=255)
    # alt piksel kaydırarak yarıya indir, hafif en-boy oynat
    W, H = max(8, int(im.width / 2 * R.uniform(0.92, 1.08))), max(8, im.height // 2)
    im = im.resize((W, H), Image.BOX if R.random() < 0.5 else Image.BILINEAR)
    if R.random() < 0.7:
        im = im.filter(ImageFilter.GaussianBlur(float(R.uniform(0, 0.028 * H + 0.25))))
    on, arka = R.uniform(150, 255), R.uniform(0, 105)
    g = np.asarray(im, np.float32) / 255
    zemin = arka + np.linspace(-1, 1, W)[None, :] * R.uniform(-14, 14) + np.linspace(-1, 1, H)[:, None] * R.uniform(-14, 14)
    a = np.clip(zemin + g * (on - zemin) + R.normal(0, R.uniform(0, 5), g.shape), 0, 255).astype(np.uint8)
    if R.random() < 0.6:
        b = io.BytesIO()
        Image.fromarray(a).save(b, "JPEG", quality=int(R.integers(35, 95)))
        a = np.asarray(Image.open(b))
    a = a.astype(np.float32)
    izin = np.asarray(im.filter(ImageFilter.MaxFilter(3)), np.float32) > 40
    # okuyucunun gördüğü: yerel açık/koyu değerleriyle 0-1
    lo, hi = np.percentile(a, 8), a.max() * 0.35 + np.percentile(a[g > 0.6], 60) * 0.65 if (g > 0.6).any() else a.max()
    return np.clip((a - lo) / max(20, hi - lo), 0, 1), izin


def ornek(fontlar, n):
    X, y = np.zeros((n, 400), np.float32), np.zeros(n, np.int64)
    i = 0
    while i < n:
        s = int(R.integers(0, 10)) if R.random() < 0.72 else int(R.integers(10, 16))
        m = SINIF[s] if s < 15 else COP[int(R.integers(0, len(COP)))]
        g = ciz(fontlar[int(R.integers(0, len(fontlar)))], m)
        if g is None:
            continue
        g, izin = g
        if s == 15 and R.random() < 0.3:  # rakamın yarısı
            c = g.shape[0 if R.random() < 0.5 else 1]
            if R.random() < 0.5:
                g, izin = g[: int(c * 0.52)], izin[: int(c * 0.52)]
            else:
                e = max(6, int(g.shape[1] * 0.5))
                g, izin = g[:, :e], izin[:, :e]
        k = kes(g, izin)
        if k is None:
            continue
        X[i], y[i] = k.reshape(-1), s
        i += 1
    return X, y


def main():
    cikti, n, tur = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 160000, int(sys.argv[3]) if len(sys.argv) > 3 else 30
    F = yazilar()
    adlar = sorted({f[3] for f in F})
    sinav_ad = set(adlar[::7])
    A, B = [f for f in F if f[3] not in sinav_ad], [f for f in F if f[3] in sinav_ad]
    print(len(A), "yazı eğitimde,", len(B), "yazı sınavda")
    X, y = ornek(A, n)
    if os.environ.get("BAK"):
        t = X[:400].reshape(20, 20, 20, 20).transpose(0, 2, 1, 3).reshape(400, 400)
        Image.fromarray((t * 255).astype(np.uint8)).resize((1200, 1200), Image.NEAREST).save(os.environ["BAK"])
    Xs, ys = ornek(B, 20000)
    H, C = 64, len(SINIF)
    W1, b1 = R.normal(0, 0.05, (400, H)).astype(np.float32), np.zeros(H, np.float32)
    W2, b2 = R.normal(0, 0.1, (H, C)).astype(np.float32), np.zeros(C, np.float32)
    P = [W1, b1, W2, b2]
    M, V = [np.zeros_like(p) for p in P], [np.zeros_like(p) for p in P]
    t, boy = 0, 256

    def ileri(X, P):
        h = np.maximum(0, X @ P[0] + P[1])
        z = h @ P[2] + P[3]
        z = z - z.max(1, keepdims=True)
        p = np.exp(z)
        return h, p / p.sum(1, keepdims=True)

    for e in range(tur):
        sira = R.permutation(n)
        lr = 0.002 * 0.5 * (1 + np.cos(np.pi * e / tur)) + 1e-5
        for i in range(0, n, boy):
            s = sira[i : i + boy]
            x = X[s]
            h, p = ileri(x, P)
            hedef = np.full((len(s), C), 0.02 / C, np.float32)
            hedef[np.arange(len(s)), y[s]] += 0.98
            dz = (p - hedef) / len(s)
            dh = (dz @ P[2].T) * (h > 0)
            G = [x.T @ dh + 1e-5 * P[0], dh.sum(0), h.T @ dz + 1e-5 * P[2], dz.sum(0)]
            t += 1
            for j in range(4):
                M[j] = 0.9 * M[j] + 0.1 * G[j]
                V[j] = 0.999 * V[j] + 0.001 * G[j] ** 2
                P[j] -= lr * (M[j] / (1 - 0.9**t)) / (np.sqrt(V[j] / (1 - 0.999**t)) + 1e-8)
        if e % 5 == 4 or e == tur - 1:
            print("tur", e + 1, "eğitim", round(float((ileri(X[:20000], P)[1].argmax(1) == y[:20000]).mean()), 5), "sınav", round(float((ileri(Xs, P)[1].argmax(1) == ys).mean()), 5), flush=True)
    # 8 bit
    o = {"s": SINIF, "g": 20, "h": H}
    Q = []
    for ad, p in (("w1", P[0]), ("b1", P[1]), ("w2", P[2]), ("b2", P[3])):
        olc = float(np.abs(p).max() / 127)
        q = np.clip(np.round(p / olc), -127, 127).astype(np.int8)
        Q.append(q.astype(np.float32) * olc)
        o[ad] = [olc, base64.b64encode(q.tobytes()).decode()]
    p = ileri(Xs, Q)[1]
    d = p.argmax(1)
    rk = ys < 10
    em = p.max(1) > 0.9
    print("8 bit sınav:", round(float((d == ys).mean()), 5), "· yalnız rakam:", round(float((d[rk] == ys[rk]).mean()), 5), "· emin (>0,9) iken rakam yanlışı:", int(((d != ys) & em & rk).sum()), "/", int((em & rk).sum()), "· emin olunan:", round(float(em[rk].mean()), 4))
    k = {}
    for a, b in zip(ys[(d != ys)], d[(d != ys)]):
        k[SINIF[a] + "→" + SINIF[b]] = k.get(SINIF[a] + "→" + SINIF[b], 0) + 1
    print(sorted(k.items(), key=lambda x: -x[1])[:14])
    json.dump(o, open(cikti, "w"))
    print(os.path.getsize(cikti), "bayt")


main()
