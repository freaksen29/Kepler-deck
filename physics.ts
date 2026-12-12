export const G = 1800;
export const SOFT = 18;
export const CONTAIN_R = 320;
export const STEP = 1 / 120;
export const TRAIL = 42;
export const MAX_BODIES = 52;
export const MAX_SPEED = 680;
export const RESTOCK_COST = 25;

/** Circular-orbit speed around a mass at the origin, with softening. */
export function circularSpeed(mass: number, r: number) {
  const r2 = r * r + SOFT * SOFT;
  const v2 = (G * mass * r * r) / Math.pow(r2, 1.5);
  return Math.sqrt(Math.max(0, v2));
}
