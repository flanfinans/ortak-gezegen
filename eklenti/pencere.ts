/** Eklentinin küçük penceresi: kodu yapıştır, halini gör, kaldır. */
import { okDegeri, type OtoNeden } from '../src/ortak/istanbul/autodarts';
import type { Hal, Istek, Kayit, SonDurum } from './ortak';

const al = <T extends HTMLElement>(id: string) => document.getElementById(id) as T, sor = (i: Istek) => chrome.runtime.sendMessage(i) as Promise<unknown>;
const NEDEN: Record<NonNullable<SonDurum['neden']>, string> = { anahtar: 'Bağlantı oyundan kaldırılmış. Yeni kod yapıştır.', kapali: 'Bağlantı oyunun ayarından kapalı.', gecersiz: 'Kod geçersiz.', ag: 'Sunucuya ulaşılamıyor, yeniden deneniyor.', sunucu: 'Sunucu cevap vermiyor, yeniden deneniyor.' };
const MAC: Record<OtoNeden, string> = { bot: 'Bu maç bota karşı, skor alınmıyor.', tek: 'Autodarts’ta tek oyuncu var, skor alınmıyor.', cok: 'Bu maçta ikiden fazla kişi var, skor alınmıyor.', tur: 'Bu oyun X01 değil, skor alınmıyor.', baska: 'Bizim maçımız değil, yollanmıyor.' };
const yaz = (id: string, m: string) => { al(id).textContent = m; };
async function ciz() {
  const h = (await sor({ t: 'hal' })) as Hal | null; if (!h) return; const yeni = !h.bagli || h.son?.neden === 'anahtar'; al('kur').hidden = !yeni; al('durum').hidden = !h.bagli;
  yaz('baglanti', h.son?.ok ? 'Oyuna bağlı.' : h.son?.neden ? NEDEN[h.son.neden] : 'Bağlı.'); al('baglanti').className = h.son && !h.son.ok && h.son.neden !== 'kapali' ? 'uyari' : '';
  yaz('sayfa', h.sayfa ? 'Autodarts sayfası açık.' : 'Autodarts sayfası açık değil. Açıksa bir kez yenile.');
  const k = h.kare, l = k?.l.at(-1), kalan = (i: 0 | 1) => { let n = l!.k[i]; l!.p.forEach((p, j) => { if ((l!.s + j) % 2 === i) n -= p; }); return n - (k!.c?.p === i && !k!.c.b ? k!.c.o.reduce((a, o) => a + okDegeri(o), 0) : 0); };
  yaz('mac', h.sayfa && h.neden && !(h.neden === 'bot' && h.son?.deneme) ? MAC[h.neden] : !h.sayfa || !k || !l ? 'Maç görülmedi.' : `${k.kisi[0].ad} ${kalan(0)}, ${k.kisi[1].ad} ${kalan(1)}. ${h.son?.deneme ? 'Deneme maçına gidiyor, kaydedilmiyor.' : h.son?.bizim === false ? 'Bizim maçımız değil, yollanmıyor.' : h.son?.bizim === null ? 'Kimin kim olduğu oyunda soruluyor. Oklar kaybolmaz.' : h.son?.oteki ? 'Skor şu an öbür bilgisayardan alınıyor.' : ''}`);
}
al('kur').addEventListener('submit', (e) => { e.preventDefault(); const k = al<HTMLInputElement>('kod'); void sor({ t: 'bagla', kod: k.value }).then((c) => { const s = c as SonDurum | null; if (s?.ok || s?.neden === 'kapali') { k.value = ''; yaz('hata', ''); } else yaz('hata', s?.neden === 'anahtar' ? 'Kod tanınmadı. Oyundan yeni kod al.' : NEDEN[s?.neden ?? 'gecersiz']); return ciz(); }); });
al('cikar').addEventListener('click', () => void sor({ t: 'cikar' }).then(ciz));
al('kayit').addEventListener('click', () => void (async () => {
  const { sekmeler } = (await chrome.storage.session.get('sekmeler')) as { sekmeler?: number[] }, l: Kayit[] = []; for (const t of sekmeler ?? []) { try { l.push((await chrome.tabs.sendMessage(t, { t: 'kayit' })) as Kayit); } catch { /* sekme kapanmış */ } }
  if (!l.length) { yaz('hata2', 'Açık Autodarts sayfası yok.'); return; } const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(l)], { type: 'application/json' })); a.download = 'autodarts-deneme-kaydi.json'; a.click(); yaz('hata2', 'İndirildi. İçinde yalnız skor ve oyuncu adları var.');
})());
void ciz(); setInterval(() => void ciz(), 2500);
