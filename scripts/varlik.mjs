/**
 * Büyük dosyalar (model, doku, bölge verisi): varliklar/ klasöründen içerik adresli kopyalar ve sabit liste.
 *   dist/v/<sha256>.bin  +  varliklar.json {"<ad>": {"h": sha256, "b": bayt}}
 * Sınırlar ev-sahibi/kopru-ev.ts'deki VARLIK ile aynıdır; aşılırsa derleme durur.
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';

const AD = /^[a-z0-9][a-z0-9._-]{0,60}$/;
const DOSYA_AZAMI = 12 * 1024 * 1024, ADET_AZAMI = 4000, LISTE_AZAMI = 400 * 1024, TOPLAM_AZAMI = 400 * 1024 * 1024;

export async function varliklariUret(listeYolu, kaynak = 'varliklar', hedef = 'dist/v') {
  const liste = {};
  let toplam = 0;
  if (existsSync(kaynak)) {
    await mkdir(hedef, { recursive: true });
    for (const d of (await readdir(kaynak, { withFileTypes: true })).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (d.name.startsWith('.') || /\.md$/i.test(d.name)) continue; // açıklama dosyaları varlık değildir
      if (!d.isFile()) throw new Error(`varliklar/${d.name}: yalnız düz dosya olabilir (alt klasör yok)`);
      if (!AD.test(d.name)) throw new Error(`varliklar/${d.name}: ad küçük harf, rakam, nokta, tire, alt çizgi olmalı (en çok 61)`);
      const veri = await readFile(`${kaynak}/${d.name}`);
      if (veri.length > DOSYA_AZAMI) throw new Error(`varliklar/${d.name}: ${veri.length} bayt > ${DOSYA_AZAMI}`);
      const h = createHash('sha256').update(veri).digest('hex');
      const yol = `${hedef}/${h}.bin`;
      if (!existsSync(yol)) { await writeFile(`${yol}.yazim`, veri); await rename(`${yol}.yazim`, yol); }
      liste[d.name] = { h, b: veri.length };
      toplam += veri.length;
    }
  }
  const metin = JSON.stringify(liste);
  if (Object.keys(liste).length > ADET_AZAMI) throw new Error(`varlık sayısı ${ADET_AZAMI} sınırını aşıyor`);
  if (Buffer.byteLength(metin) > LISTE_AZAMI) throw new Error('varliklar.json 400 KB sınırını aşıyor');
  if (toplam > TOPLAM_AZAMI) throw new Error('varlıkların toplamı 400 MB oturum sınırını aşıyor');
  await writeFile(listeYolu, metin);
  return { adet: Object.keys(liste).length, bayt: toplam };
}
