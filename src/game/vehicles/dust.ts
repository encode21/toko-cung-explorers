/** Dust that people kick up. TireEffects draws it from the same pool as the tyres. */
export const dustQueue: { x: number; y: number; z: number; strength: number; size: number }[] = [];
export function kickDust(x: number, y: number, z: number, strength: number, size: number) {
  if (dustQueue.length < 24) dustQueue.push({ x, y, z, strength, size });
}
