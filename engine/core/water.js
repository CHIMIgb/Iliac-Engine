/**
 * core/water.js — Vadeo: efecto del agua en el jugador (MVP T1).
 * Puro y sin Three. El agua es DATO del contrato (`world.water`); la física
 * existente (core/physics.js) no conoce el agua: Engine3D consume los factores
 * de aquí para ajustar velocidad y gravedad en el bucle de juego.
 * Sin natación: el agua de la demo es vadeable (río poco profundo); el nado
 * real queda post-demo.
 */

/** Multiplicador de velocidad horizontal estando en agua. */
export const WATER_SPEED_DRAG = 0.55;

/** Multiplicador de gravedad en agua (caída amortiguada: se hunde despacio). */
export const WATER_GRAVITY_DRAG = 0.35;

/** Metros de profundidad a los pies para considerar al jugador "en el agua". */
const SUBMERGED_MIN = 0.05;

/** Profundidad de agua a la altura de los PIES (0 = fuera del agua). */
export function waterDepthAt(world, feetZ) {
  const level = world?.water?.level;
  if (typeof level !== 'number' || !Number.isFinite(level)) return 0;
  return Math.max(0, level - feetZ);
}

/** true si los pies están sumergidos (más de SUBMERGED_MIN bajo el nivel). */
export function isSubmerged(world, feetZ) {
  return waterDepthAt(world, feetZ) > SUBMERGED_MIN;
}

/** Factor de velocidad horizontal (1 fuera del agua). */
export function speedFactor(world, feetZ) {
  return isSubmerged(world, feetZ) ? WATER_SPEED_DRAG : 1;
}

/** Factor de gravedad (1 fuera del agua). */
export function gravityFactor(world, feetZ) {
  return isSubmerged(world, feetZ) ? WATER_GRAVITY_DRAG : 1;
}
