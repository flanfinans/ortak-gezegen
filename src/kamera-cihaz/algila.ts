/**
 * Kişi algılama, kendi iş parçacığında: kameranın ve oyunun akışını hiç bekletmez. MediaPipe Pose Landmarker (Google, Apache-2.0), bütünüyle bu cihazda
 * çalışır; görüntü hiçbir yere gitmez. Yalnız vücut noktaları alınır; yüz tanıma yoktur, sonuç saklanmaz. Dosyalar panelle gelir, dışarıdan indirilmez.
 */
import { PoseLandmarker } from '@mediapipe/tasks-vision';
import type { Nokta } from './takip';
export type AlgiIste = { ac: { yol: string; w: string; m: string } } | { k: ImageBitmap; t: number };
export type AlgiCevap = { hazir: boolean } | { l: Nokta[][]; /** ms */ sure: number } | { bozuk: true };
const soyle = (v: AlgiCevap) => (self as unknown as { postMessage(v: AlgiCevap): void }).postMessage(v); let p: PoseLandmarker | null = null;
async function ac({ yol, w, m }: { yol: string; w: string; m: string }) {
  const c = await fetch(`${yol}kisi.task?${m}`); if (!c.ok) throw new Error('model alınamadı'); const model = new Uint8Array(await c.arrayBuffer());
  const kur = (delegate: 'GPU' | 'CPU') => PoseLandmarker.createFromOptions({ wasmLoaderPath: `${yol}vision_wasm_internal.js?${w}`, wasmBinaryPath: `${yol}vision_wasm_internal.wasm?${w}` },
    { baseOptions: { modelAssetBuffer: model, delegate }, canvas: new OffscreenCanvas(1, 1), runningMode: 'VIDEO', numPoses: 3, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
  p = await kur('GPU').catch(() => kur('CPU'));
}
self.onmessage = (e: MessageEvent<AlgiIste>) => {
  const v = e.data; if ('ac' in v) { ac(v.ac).then(() => soyle({ hazir: true }), () => soyle({ hazir: false })); return; }
  try { const b = performance.now(), s = p!.detectForVideo(v.k, v.t), l = s.landmarks.map((x) => x.map((n) => ({ x: n.x, y: n.y, visibility: n.visibility }))); s.close(); v.k.close(); soyle({ l, sure: performance.now() - b }); } catch { soyle({ bozuk: true }); }
};
