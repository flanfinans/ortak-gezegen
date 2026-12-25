/** Kural hesabının süresi: node inceleme/olcum.mjs hiz */
import { oyna } from './olcum-oyun';
import { hesapla } from '../src/ortak/istanbul/kurallar';
export default () => {
  for (const set of [20, 60]) { const t0 = performance.now(), y = oyna({ tohum: 7, set, evler: ['levent', 'erenkoy'], kasa: [14, 4], teklif: 0.3 }), t1 = performance.now(); for (let i = 0; i < 20; i++) hesapla(y.g); const t2 = performance.now(); console.log(`${set} set: kurma ${Math.round(t1 - t0)} ms, tek hesap ${((t2 - t1) / 20).toFixed(1)} ms, ${y.g.hamleler.length} hamle, ${y.d.olaylar.length} olay, ${y.d.reddedilen.length} red`); }
};
