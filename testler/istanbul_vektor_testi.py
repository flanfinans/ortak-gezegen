"""Python kuralları (ev-sahibi/istanbul_kurallar.py) TypeScript çıktısıyla birebir aynı mı?

    python3 -B testler/istanbul_vektor_testi.py
Vektörler: testler/istanbul-vektorler.json (node scripts/istanbul-vektor.mjs üretir).
"""
import json
import os
import sys
import unittest

BURASI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(BURASI, "..", "ev-sahibi"))
sys.dont_write_bytecode = True
import istanbul_kurallar as K  # noqa: E402

with open(os.path.join(BURASI, "istanbul-vektorler.json"), encoding="utf-8") as f:
    V = json.load(f)
SEMTLER, SIMGELER = V["semtler"], V["simgeler"]


class VektorTesti(unittest.TestCase):
    maxDiff = None

    def test_en_az_kirk_oyun(self):
        self.assertGreaterEqual(len(V["vakalar"]), 40)

    def test_red_metinleri_ayni(self):
        self.assertEqual(K.RED_METNI, V["redMetni"])

    def test_tam_cikti_aynı(self):
        for v in V["vakalar"]:
            o = v.get("oranlar", V["oranlar"])
            with self.subTest(v["ad"]):
                d = K.hesapla(v["girdi"], SEMTLER, SIMGELER, o)
                self.assertEqual(d, v["beklenen"])
                for s in v["secenekler"]:
                    self.assertEqual(K.odul_secenekleri(d, s["hak"], SEMTLER, o), s["sonuc"])
                for t in K.TARAFLAR:
                    self.assertEqual(K.duello_secenekleri(d, t, SEMTLER), v["duello"][t])
                    self.assertEqual(K.kira_toplami(d, t, SEMTLER, o), v["kira"][t])
                    self.assertEqual(K.sehir_degeri(d, t, SEMTLER, o), v["deger"][t])

    def test_hamle_dene_aynı(self):
        sayi = 0
        for v in V["vakalar"]:
            o = v.get("oranlar", V["oranlar"])
            maclar = {m["id"]: m for m in v["girdi"]["maclar"]}
            for i, x in enumerate(v["denemeler"]):
                sayi += 1
                g = {"maclar": [maclar[k] for k in v["sirali"]["maclar"][:x["macSayisi"]]],
                     "seriler": v["girdi"]["seriler"][:x["seriSayisi"]], "hamleler": v["girdi"]["hamleler"][:x["hamleSayisi"]],
                     "olaylar": v["girdi"]["olaylar"]}
                with self.subTest("%s/%d" % (v["ad"], i)):
                    # denemeler silmelerden sonraki son kayıtlarla hesaplanmıştır (üreten betikle aynı)
                    self.assertEqual(K.hamle_dene(g, x["hamle"], SEMTLER, SIMGELER, o), x["neden"])
        self.assertGreater(sayi, 100)


class VarsayilanVeriTesti(unittest.TestCase):
    def test_depodaki_veriyle_calisir(self):
        d = K.hesapla({"maclar": [], "seriler": [], "hamleler": []})
        self.assertEqual(len(d["semtler"]), len(K.semtler_listesi()))
        self.assertGreater(len(d["semtler"]), 200)


if __name__ == "__main__":
    unittest.main()
