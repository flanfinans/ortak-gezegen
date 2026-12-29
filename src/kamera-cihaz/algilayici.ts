/**
 * Kişi algılama: MediaPipe Pose Landmarker (Google, Apache-2.0), bütünüyle bu cihazda çalışır. Görüntü hiçbir yere gitmez.
 * Yalnız vücut noktaları alınır; yüz tanıma yoktur, sonuç saklanmaz. Model dosyaları panelle gelir (/izle/kamera/...), dışarıdan indirilmez.
 */
import { PoseLandmarker } from '@mediapipe/tasks-vision';
import type { Nokta } from './takip';

export type Algilayici = { bul(k: HTMLCanvasElement, t: number): Nokta[][]; kapat(): void };
const YOL = '/izle/kamera/';
/** Dosyaların sürümü sayfadadır; boşsa bu panelde model yoktur ve takip kapalı kalır */
const surum = () => document.body.dataset.model ?? '';
export const algiVar = () => /^[0-9a-f-]+\.[0-9a-f-]+$/.test(surum());
export async function algilayiciAc(): Promise<Algilayici> {
  if (!algiVar()) throw new Error('model yok'); const [w, m] = surum().split('.');
  const c = await fetch(`${YOL}kisi.task?${m}`); if (!c.ok) throw new Error('model alınamadı'); const model = new Uint8Array(await c.arrayBuffer());
  const ac = (delegate: 'GPU' | 'CPU') => PoseLandmarker.createFromOptions({ wasmLoaderPath: `${YOL}vision_wasm_internal.js?${w}`, wasmBinaryPath: `${YOL}vision_wasm_internal.wasm?${w}` },
    { baseOptions: { modelAssetBuffer: model, delegate }, runningMode: 'VIDEO', numPoses: 3, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
  const p = await ac('GPU').catch(() => ac('CPU'));
  return { bul: (k, t) => { const s = p.detectForVideo(k, t), l = s.landmarks.map((x) => x.map((n) => ({ x: n.x, y: n.y, visibility: n.visibility }))); s.close(); return l; }, kapat: () => p.close() };
}
