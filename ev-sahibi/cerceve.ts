/**
 * Çerçeve yükleyici sayfası (iki panel de kendi adresinden sunar; ör. /ortak-gezegen-cerceve).
 *
 * Neden: Mac'te Dock'a eklenen Safari web uygulamaları kendi kapsamının (scope) dışındaki gezintileri açmaz; "srcdoc" ile
 * açılan çerçeve (about:srcdoc) orada hiç yüklenmeyebilir. Bu sayfa panelin kendi adresinde olduğu için kapsam içindedir.
 *
 * Yalıtım değişmez: sayfa her zaman sandbox içinde çalışır (çerçevenin sandbox özelliği ve ayrıca sunucunun gönderdiği
 * "Content-Security-Policy: sandbox allow-scripts" başlığı; sayfa doğrudan açılsa bile ayrı, boş bir kökende çalışır),
 * ağa çıkamaz (connect-src 'none') ve yalnızca panelin kendisinin çerçevesine konabilir (frame-ancestors 'self').
 * Sayfanın kendisinde modül kodu yoktur: ev sahibi, modülün ana.js / ana.css dosyalarını postMessage ile verir.
 */

/** Çerçevenin güvenlik politikası (srcdoc'ta meta etiketiyle, yükleyici sayfada ayrıca HTTP başlığıyla uygulanır) */
export const CERCEVE_CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; font-src 'none'; media-src 'none'; frame-src 'none'; worker-src 'none'; base-uri 'none'; form-action 'none'";

/** Yükleyici sayfası sunulurken gönderilecek HTTP başlıkları */
export const CERCEVE_BASLIKLARI: Record<string, string> = {
  'Content-Type': 'text/html; charset=utf-8',
  'Content-Security-Policy': `${CERCEVE_CSP}; frame-ancestors 'self'; sandbox allow-scripts`,
  'X-Frame-Options': 'SAMEORIGIN',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-cache',
};

/**
 * Yükleyici: çalışınca "yuklendi" der; ev sahibinden (yalnızca parent'tan, bir kez) { tip: 'kod', js, css } gelince
 * stili ve betiği sayfaya ekler. Modül ayağa kalkmadan oluşan hataları "hata" olarak iletir.
 */
export const CERCEVE_HTML = `<!doctype html><html lang="tr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="${CERCEVE_CSP}"><meta name="referrer" content="no-referrer">
<style>html,body{margin:0;height:100%;background:#03050f}</style></head><body><div id="kok"></div>
<script>(function(){if(window.parent===window)return;var K='ortak-gezegen',P=1,alindi=false;
var g=function(m){try{m.kanal=K;m.protokol=P;parent.postMessage(m,'*')}catch(e){}};
addEventListener('error',function(e){g({tip:'hata',mesaj:String((e&&e.message)||'betik hatası')})});
addEventListener('message',function(e){if(alindi||e.source!==parent)return;var m=e.data;
if(!m||m.kanal!==K||m.tip!=='kod'||typeof m.js!=='string')return;alindi=true;
var st=document.createElement('style');st.textContent=typeof m.css==='string'?m.css:'';document.head.appendChild(st);
var s=document.createElement('script');s.textContent=m.js;document.body.appendChild(s);});
g({tip:'yuklendi'});})();</script></body></html>`;
