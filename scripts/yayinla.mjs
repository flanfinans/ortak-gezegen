/**
 * Yayın dalı (gh-pages) işlemleri — GitHub Actions çalıştırır:
 *   node scripts/yayinla.mjs yayinla 1.0.42   → dist/ içeriğini s/1.0.42/ altına koyar, kanal.json'da güncel sürüm yapar
 *     (tarayıcı eklentisinin zip'i dist/eklenti/ → dalın kökündeki eklenti/: adresi sürümden bağımsızdır)
 *     (büyük dosyalar dist/v/ → dalın kökündeki v/<sha256>.bin; sürümler paylaşır, aynı özet yeniden kopyalanmaz)
 *   node scripts/yayinla.mjs geri-al [1.0.40] → kanal.json'daki güncel sürümü öncekine (ya da verilene) döndürür
 * kanal.json: { guncel, gecmis: [daha eski çalışan sürümler, yeniden eskiye], geriAlinan: [...], zaman }
 * Paneller önce "guncel"i dener; açılmazsa kendi tarayıcılarında en son çalışanı, sonra "gecmis"tekileri.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const [islem, surumArg] = process.argv.slice(2);
const KALIP = /^[0-9A-Za-z._-]{1,40}$/;
const git = (...a) => execFileSync('git', a, { stdio: ['ignore', 'pipe', 'inherit'] }).toString().trim();
const YER = '.yayin';

rmSync(YER, { recursive: true, force: true });
const dalVar = (() => { try { git('fetch', 'origin', 'gh-pages', '--depth=1'); return true; } catch { return false; } })();
if (dalVar) git('worktree', 'add', '-f', YER, 'origin/gh-pages');
else { git('worktree', 'add', '--detach', YER); execFileSync('git', ['-C', YER, 'checkout', '--orphan', 'gh-pages']); execFileSync('git', ['-C', YER, 'rm', '-rfq', '.']); }

const kanalYolu = `${YER}/kanal.json`;
const kanal = existsSync(kanalYolu) ? JSON.parse(readFileSync(kanalYolu, 'utf8')) : { guncel: null, gecmis: [], geriAlinan: [] };
kanal.gecmis ??= []; kanal.geriAlinan ??= [];
let mesaj;

if (islem === 'yayinla') {
  const s = surumArg; if (!KALIP.test(s ?? '')) throw new Error('Sürüm geçersiz');
  mkdirSync(`${YER}/s/${s}`, { recursive: true });
  // v/ (ortak varlıklar) ve yerel deneme artıkları (s/, kanal.json) sürüm klasörüne girmez
  const disarida = new Set(['dist/v', 'dist/s', 'dist/eklenti', 'dist/kanal.json']);
  cpSync('dist', `${YER}/s/${s}`, { recursive: true, filter: (yol) => !disarida.has(yol.replace(/\\/g, '/')) });
  const zip = 'istanbul-dart-skoru.zip'; if (existsSync(`dist/eklenti/${zip}`)) { mkdirSync(`${YER}/eklenti`, { recursive: true }); cpSync(`dist/eklenti/${zip}`, `${YER}/eklenti/${zip}`); }
  const varliklar = existsSync('dist/varliklar.json') ? JSON.parse(readFileSync('dist/varliklar.json', 'utf8')) : {};
  mkdirSync(`${YER}/v`, { recursive: true });
  for (const { h } of Object.values(varliklar)) {
    if (!/^[0-9a-f]{64}$/.test(h)) throw new Error('Varlık özeti geçersiz');
    if (!existsSync(`${YER}/v/${h}.bin`)) cpSync(`dist/v/${h}.bin`, `${YER}/v/${h}.bin`);
  }
  if (kanal.guncel && kanal.guncel !== s) kanal.gecmis = [kanal.guncel, ...kanal.gecmis.filter((x) => x !== kanal.guncel && x !== s)].slice(0, 20);
  kanal.guncel = s;
  mesaj = `Yayın: ${s}`;
} else if (islem === 'geri-al') {
  const hedef = surumArg || kanal.gecmis[0];
  if (!hedef || !KALIP.test(hedef) || !existsSync(`${YER}/s/${hedef}/index.html`)) throw new Error(`Geri alınacak sürüm bulunamadı: ${hedef ?? '(yok)'}`);
  if (kanal.guncel && kanal.guncel !== hedef) kanal.geriAlinan = [kanal.guncel, ...kanal.geriAlinan].slice(0, 20);
  kanal.gecmis = kanal.gecmis.filter((x) => x !== hedef && !kanal.geriAlinan.includes(x));
  kanal.guncel = hedef;
  mesaj = `Geri alındı: ${hedef}`;
} else throw new Error('Kullanım: yayinla <sürüm> | geri-al [sürüm]');

kanal.zaman = new Date().toISOString();
writeFileSync(kanalYolu, JSON.stringify(kanal, null, 2) + '\n');
writeFileSync(`${YER}/.nojekyll`, '');
writeFileSync(`${YER}/index.html`, `<!doctype html><meta charset="utf-8"><title>Ortak Gezegen</title>
<body style="font-family:system-ui;background:#03050f;color:#c7cdf0;padding:32px;line-height:1.6">
<h1>Ortak Gezegen</h1><p>Bu adres modülün yayın yeridir; gezegen panellerin içinde (yalıtılmış çerçevede) açılır.</p>
<p>Güncel sürüm: <b>${kanal.guncel}</b> · <a style="color:#7dd3fc" href="kanal.json">kanal.json</a></p></body>
`);
execFileSync('git', ['-C', YER, 'add', '-A']);
execFileSync('git', ['-C', YER, '-c', 'user.name=github-actions[bot]', '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com', 'commit', '-qm', mesaj]);
execFileSync('git', ['-C', YER, 'push', 'origin', 'HEAD:gh-pages'], { stdio: 'inherit' });
console.log(mesaj);
