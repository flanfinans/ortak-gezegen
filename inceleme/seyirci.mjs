/** Denemelerde davetli seyircinin sayfasıyla ortak işler: taraf seçme, yazma, sohbetin üstündeki satır, ok kutuları */
import { bekle } from './pencere.mjs';
/** Sohbetin üstündeki satır: tarafı, "Gönderildi.", hata ya da bağlantı */
export const durum = (p) => p.evaluate(() => document.querySelector('.iz-sohbet-ust')?.innerText.replace(/\s+/g, ' ').trim() ?? '');
/** Adını yazar, tarafına dokunur; olmazsa nedenini döner */
export const sec = async (p, ad, taraf) => { await p.waitForSelector('.iz-secim'); await p.fill('#iz-ad', ad); await p.click(`.iz-secim .${taraf}`); await bekle(700); return p.evaluate(() => document.querySelector('.iz-secim .iz-hata')?.textContent ?? document.querySelector('.iz-sohbet-ust')?.innerText.replace(/\s+/g, ' ').trim() ?? ''); };
/** Yazar, gönderir; sayfanın cevabını döner */
export const yaz = async (p, m) => { await p.fill('#iz-mesaj', m); await p.click('.iz-yaz button[type=submit]'); await bekle(500); return durum(p); };
/** Bu turun atılmış okları: "T20 20" */
export const oklar = (p) => p.evaluate(() => [...document.querySelectorAll('.iz-oklar .is-atilan')].map((x) => x.textContent).join(' '));
