/**
 * core/scatter.js — dispersión procedural de vegetación (MVP T2).
 * Puro y sin Three: con la MISMA seed produce SIEMPRE la misma lista de
 * árboles (LCG determinista). Excluye el agua (margen de orilla) y las
 * pendientes fuertes (gradiente muestreado). Los `tipos` son claves de
 * `world.textures`; sin textura cargada el render ignora el tipo.
 */
import { buildSectorIndex, getSectorAt, getFloorHeightAt } from './sector.js';
import { sectorSlopeAngle } from './terrain.js';

/** Ángulo máximo de pendiente (rad) para plantar: ~36°. */
export const VEG_SLOPE_LIMIT = Math.PI / 5;
/** Margen (m) sobre el nivel del agua: nada de árboles en ni pegados al agua. */
const SHORE_MARGIN = 0.3;
/** Tope de seguridad por si la densidad se dispara en mapas enormes. */
const MAX_ITEMS = 5000;

/** LCG determinista (misma semilla → misma secuencia). */
function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

/** Pendiente MÁXIMA del sector (por alturas de vértice, vía terrain.js) —
 *  cacheada por id: el scatter consulta muchos puntos del mismo sector. */
function slopeOf(world, sector, vertexMap, cache) {
  const hit = cache.get(sector.id);
  if (hit != null) return hit;
  const fh = sector.floorH;
  const heights = sector.vertexIds.map((vid, i) =>
    Array.isArray(fh) ? (typeof fh[i] === 'number' ? fh[i] : 0) : typeof fh === 'number' ? fh : 0,
  );
  let cell = 0;
  const n = sector.vertexIds.length;
  for (let i = 0; i < n; i++) {
    const a = vertexMap.get(sector.vertexIds[i]);
    const b = vertexMap.get(sector.vertexIds[(i + 1) % n]);
    if (a && b) cell += Math.hypot(b.x - a.x, b.y - a.y);
  }
  cell = Math.max(cell / n, 1e-6);
  const angle = sectorSlopeAngle(heights, cell);
  cache.set(sector.id, angle);
  return angle;
}

/**
 * Dispersa vegetación sobre el mundo: `{ x, y, floor, tipo, scale }[]`.
 * Determinista con `veg.seed`; densidad = árboles por m² del bounding box
 * de los vértices. Excluye: fuera de sector, agua (+orilla), pendientes
 * fuertes. `tipos` vacío o density <= 0 → [].
 */
export function scatterVegetation(world) {
  const veg = world?.vegetation;
  if (!veg || typeof veg !== 'object') return [];
  const { seed = 1, density = 0.01, tipos = [], scaleMin = 0.8, scaleMax = 1.3 } = veg;
  if (!Array.isArray(tipos) || tipos.length === 0 || !(density > 0)) return [];

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const v of world.vertices || []) {
    if (typeof v.x !== 'number' || typeof v.y !== 'number') continue;
    if (v.x < minX) minX = v.x;
    if (v.x > maxX) maxX = v.x;
    if (v.y < minY) minY = v.y;
    if (v.y > maxY) maxY = v.y;
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return [];

  const area = Math.max(0, (maxX - minX) * (maxY - minY));
  const count = Math.min(MAX_ITEMS, Math.floor(area * density));
  const rng = makeRng(seed);
  const idx = buildSectorIndex(world);
  const slopeCache = new Map();
  const level = typeof world.water?.level === 'number' ? world.water.level : null;
  const items = [];

  for (let i = 0; i < count; i++) {
    const x = minX + rng() * (maxX - minX);
    const y = minY + rng() * (maxY - minY);
    // getSectorAt (STRICTO): solo sectores que CONTIENEN el punto. Con
    // OrNearest el piso se extrapola fuera del polígono → árboles flotando
    // en los bordes (bug 2026-12-15 del usuario).
    const sector = getSectorAt(world, x, y, idx.vertexMap);
    if (!sector) continue;
    const floor = getFloorHeightAt(world, sector, x, y, idx.vertexMap);
    // Agua (+ margen de orilla): no plantar.
    if (level != null && floor < level + SHORE_MARGIN) continue;
    // Pendiente fuerte del sector: no plantar.
    if (slopeOf(world, sector, idx.vertexMap, slopeCache) > VEG_SLOPE_LIMIT) continue;
    const tipo = tipos[Math.floor(rng() * tipos.length) % tipos.length];
    const scale = scaleMin + rng() * Math.max(0, scaleMax - scaleMin);
    // rotY: variedad de orientación (la usan los árboles 3D; los billboards la ignoran).
    const rotY = rng() * Math.PI * 2;
    items.push({ x, y, floor, tipo, scale, rotY });
  }
  return items;
}
