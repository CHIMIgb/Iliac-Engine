/**
 * Tests del scatter de vegetación (MVP T2): determinismo por seed, conteo por
 * densidad, exclusión de agua (+orilla) y pendientes fuertes, y validación del
 * contrato `world.vegetation` (aditivo: sin vegetation todo sigue válido).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateProject } from '../../contract/project-schema.js';
import { scatterVegetation, VEG_SLOPE_LIMIT } from '../../engine/core/scatter.js';

/** Mundo plano 10×10: `veg` → world.vegetation, `floorH` del piso (número o
 *  array por vértice para pendientes), `worldExtras` → resto de world (agua…). */
function flatWorld(veg, floorH = 0, worldExtras = {}) {
  return {
    meta: { name: 'test', schemaVersion: 3 },
    camera: { posX: 5, posY: 5, posZ: 2, yaw: 0, pitch: 0 },
    world: {
      vertices: [
        { id: 'v0', x: 0, y: 0 },
        { id: 'v1', x: 10, y: 0 },
        { id: 'v2', x: 10, y: 10 },
        { id: 'v3', x: 0, y: 10 },
      ],
      sectors: [{ id: 's0', vertexIds: ['v0', 'v1', 'v2', 'v3'], floorH, ceilH: 20, ceilTex: 'sky' }],
      walls: [
        { id: 'w0', a: 'v0', b: 'v1', sectorFront: 's0', sectorBack: null },
        { id: 'w1', a: 'v1', b: 'v2', sectorFront: 's0', sectorBack: null },
        { id: 'w2', a: 'v2', b: 'v3', sectorFront: 's0', sectorBack: null },
        { id: 'w3', a: 'v3', b: 'v0', sectorFront: 's0', sectorBack: null },
      ],
      ...worldExtras,
      vegetation: veg,
    },
  };
}

test('contrato: sin vegetation el proyecto es válido (aditivo)', () => {
  const r = validateProject(flatWorld(null));
  assert.equal(r.valid, true, r.errors.join(' | '));
});

test('contrato: vegetation válido con solo tipos', () => {
  const r = validateProject(flatWorld({ tipos: ['tree_oak'] }));
  assert.equal(r.valid, true, r.errors.join(' | '));
  assert.ok(r.warnings.some((w) => w.includes('tree_oak')), 'avisa por textura inexistente');
});

test('contrato: tipos vacío / no array / seed no entera / density negativa → error', () => {
  for (const veg of [{ tipos: [] }, { tipos: 'roble' }, { tipos: ['t'], seed: 1.5 }, { tipos: ['t'], density: -0.1 }]) {
    const r = validateProject(flatWorld(veg));
    assert.equal(r.valid, false, JSON.stringify(veg));
  }
});

test('contrato: especie 3D conocida (pino) no avisa; desconocida sí', () => {
  const ok = validateProject(flatWorld({ tipos: ['pino', 'roble', 'arbusto'] }));
  assert.equal(ok.valid, true, ok.errors.join(' | '));
  assert.equal(ok.warnings.length, 0, ok.warnings.join(' | '));
  const warn = validateProject(flatWorld({ tipos: ['pino', 'secuoya'] }));
  assert.equal(warn.valid, true);
  assert.ok(warn.warnings.some((w) => w.includes('secuoya')));
});

test('contrato: scaleMax < scaleMin → error', () => {
  const r = validateProject(flatWorld({ tipos: ['t'], scaleMin: 2, scaleMax: 1 }));
  assert.equal(r.valid, false);
});

test('scatter: sin vegetation o sin tipos → vacío', () => {
  assert.deepEqual(scatterVegetation(flatWorld(null).world), []);
  assert.deepEqual(scatterVegetation(flatWorld({ tipos: [] }).world), []);
  assert.deepEqual(scatterVegetation(flatWorld({ tipos: ['t'], density: 0 }).world), []);
});

test('scatter: densidad → count ≈ área × densidad (100 m² × 0.05 = 5)', () => {
  const items = scatterVegetation(flatWorld({ seed: 3, density: 0.05, tipos: ['a', 'b'] }).world);
  assert.equal(items.length, 5);
  for (const it of items) {
    assert.ok(['a', 'b'].includes(it.tipo));
    assert.ok(it.scale >= 0.8 && it.scale <= 1.3);
    assert.ok(it.x >= 0 && it.x <= 10 && it.y >= 0 && it.y <= 10);
    assert.ok(typeof it.rotY === 'number' && it.rotY >= 0 && it.rotY < Math.PI * 2);
  }
});

test('scatter: determinista — la misma seed produce exactamente los mismos árboles', () => {
  const a = scatterVegetation(flatWorld({ seed: 42, density: 0.05, tipos: ['a'] }).world);
  const b = scatterVegetation(flatWorld({ seed: 42, density: 0.05, tipos: ['a'] }).world);
  assert.deepEqual(a, b);
  const c = scatterVegetation(flatWorld({ seed: 43, density: 0.05, tipos: ['a'] }).world);
  assert.notDeepEqual(a, c);
});

test('scatter: excluye el agua y su orilla (margen 0.3 m)', () => {
  const items = scatterVegetation(flatWorld(
    { seed: 1, density: 0.05, tipos: ['a'] },
    0,
    { water: { level: 5 } },
  ).world);
  assert.equal(items.length, 0); // piso 0 muy por debajo del nivel 5
  // Con el agua muy baja (piso 5 m por encima del nivel), sí planta:
  const ok = scatterVegetation(flatWorld(
    { seed: 1, density: 0.05, tipos: ['a'] },
    5,
    { water: { level: 0 } },
  ).world);
  assert.equal(ok.length, 5);
});

test('scatter: excluye pendientes fuertes (≥ VEG_SLOPE_LIMIT ≈ 36°)', () => {
  // Rampa: v2/v3 a 12 m sobre v0/v1 → gradiente > 45° en todo el sector.
  const items = scatterVegetation(flatWorld(
    { seed: 1, density: 0.05, tipos: ['a'] },
    [0, 0, 12, 12],
  ).world);
  assert.equal(items.length, 0);
  // Y un plano sí planta (sanea el fixture).
  const flat = scatterVegetation(flatWorld({ seed: 1, density: 0.05, tipos: ['a'] }, 0).world);
  assert.equal(flat.length, 5);
  assert.ok(VEG_SLOPE_LIMIT > 0);
});
