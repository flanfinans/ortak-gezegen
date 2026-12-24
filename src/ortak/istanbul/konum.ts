/** Oyun koordinatı (metre; x doğu, z güney) ↔ gerçek enlem ve boylam. scripts/istanbul/ortak.mjs içindeki dönüşümün aynısı ve tersi. */
export const LAT0 = 41.045, LON0 = 29.015, KX = 111320 * Math.cos((LAT0 * Math.PI) / 180), KZ = 111050;
export const enlemBoylam = (x: number, z: number) => ({ enlem: LAT0 - z / KZ, boylam: LON0 + x / KX });
export const yerel = (enlem: number, boylam: number) => ({ x: (boylam - LON0) * KX, z: -(enlem - LAT0) * KZ });
