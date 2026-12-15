/**
 * Tests del agua (MVP T1): validación del contrato (`world.water`) y del
 * vadeo (core/water.js: factores de velocidad/gravedad según profundidad).
 * Aditivo: sin water el proyecto sigue válido y los factores son 1.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateProject } from '../../contract/project-schema.js';
import {
  waterDepthAt,
  isSubmerged,
  speedFactor,
  gravityFactor,
  WATER_SPEED_DRAG,
  WATER_GRAVITY_DRAG,
} from '../../engine/core/water.js';

/** Proyecto mínimo válido (sala 10x10, 4 paredes). */
function baseProject(worldExtras = {}) {
  return {
    meta: { name: 'test', schemaVersion: 3 },
    camera: { posX: 2, posY: 2, posZ: 0.5, yaw: 0, pitch: 0 },
    world: {
      vertices: [
        { id: 'v0', x: 0, y: 0 },
        { id: 'v1', x: 10, y: 0 },
        { id: 'v2', x: 10, y: 10 },
        { id: 'v3', x: 0, y: 10 },
      ],
      sectors: [{ id: 's0', vertexIds: ['v0', 'v1', 'v2', 'v3'], floorH: 0, ceilH: 3 }],
      walls: [
        { id: 'w0', a: 'v0', b: 'v1', sectorFront: 's0', sectorBack: null },
        { id: 'w1', a: 'v1', b: 'v2', sectorFront: 's0', sectorBack: null },
        { id: 'w2', a: 'v2', b: 'v3', sectorFront: 's0', sectorBack: null },
        { id: 'w3', a: 'v3', b: 'v0', sectorFront: 's0', sectorBack: null },
      ],
      ...worldExtras,
    },
  };
}

test('contrato: sin world.water el proyecto es válido (aditivo)', () => {
  const r = validateProject(baseProject());
  assert.equal(r.valid, true, r.errors.join(' | '));
});

test('contrato: water válido con solo level; opacidad/tint/scroll opcionales', () => {
  const r = validateProject(baseProject({ water: { level: 0.5 } }));
  assert.equal(r.valid, true, r.errors.join(' | '));
});

test('contrato: water completo válido', () => {
  const r = validateProject(baseProject({
    water: { level: -0.2, opacity: 0.85, tint: '#3b6ea5', scrollSpeed: 0.04 },
  }));
  assert.equal(r.valid, true, r.errors.join(' | '));
});

test('contrato: water sin level → error', () => {
  const r = validateProject(baseProject({ water: {} }));
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.includes('world.water.level')));
});

test('contrato: opacity fuera de rango, tint inválido y scrollSpeed negativo → error', () => {
  const r1 = validateProject(baseProject({ water: { level: 0.5, opacity: 1.5 } }));
  assert.ok(r1.errors.some((e) => e.includes('opacity')));
  const r2 = validateProject(baseProject({ water: { level: 0.5, tint: 'azul' } }));
  assert.ok(r2.errors.some((e) => e.includes('tint')));
  const r3 = validateProject(baseProject({ water: { level: 0.5, scrollSpeed: -1 } }));
  assert.ok(r3.errors.some((e) => e.includes('scrollSpeed')));
});

test('contrato: water no-objeto → error', () => {
  const r = validateProject(baseProject({ water: 'río' }));
  assert.equal(r.valid, false);
});

test('vadeo: sin agua la profundidad es 0 y los factores son 1', () => {
  const world = {};
  assert.equal(waterDepthAt(world, -2), 0);
  assert.equal(isSubmerged(world, -2), false);
  assert.equal(speedFactor(world, -2), 1);
  assert.equal(gravityFactor(world, -2), 1);
});

test('vadeo: pies sobre el nivel del agua → fuera del agua', () => {
  const world = { water: { level: 0.5 } };
  assert.equal(waterDepthAt(world, 0.6), 0);
  assert.equal(isSubmerged(world, 0.6), false);
  assert.equal(speedFactor(world, 0.6), 1);
});

test('vadeo: pies bajo el nivel → profundidad positiva y factores de arrastre', () => {
  const world = { water: { level: 0.5 } };
  assert.ok(Math.abs(waterDepthAt(world, 0.2) - 0.3) < 1e-9);
  assert.equal(isSubmerged(world, 0.2), true);
  assert.equal(speedFactor(world, 0.2), WATER_SPEED_DRAG);
  assert.equal(gravityFactor(world, 0.2), WATER_GRAVITY_DRAG);
});

test('vadeo: margen de shallow (<= 5 cm de profundidad) no cuenta como mojado', () => {
  const world = { water: { level: 0.5 } };
  assert.equal(isSubmerged(world, 0.46), false); // 4 cm
  assert.equal(speedFactor(world, 0.46), 1);
});
