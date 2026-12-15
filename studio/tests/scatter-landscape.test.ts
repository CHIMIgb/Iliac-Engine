/**
 * Test de integración del scatter (MVP T2): la vegetación funciona sobre el
 * MAPA POR DEFECTO real (2601 vértices, terreno con montaña y río) — no solo
 * en fixtures planos. Cubre el repro del bug del usuario: sin texturas en el
 * proyecto no hay claves válidas, pero el scatter en sí debe plantar.
 */
import { describe, it, expect } from 'vitest';
import { sampleProject, buildDefaultDoc } from '../src/sample-project';
import { scatterVegetation } from '@engine/core/scatter.js';

describe('scatter sobre el mapa por defecto (integración)', () => {
  it('planta árboles en el mapa real con densidad de demo', () => {
    const doc = buildDefaultDoc();
    const world = { ...doc.world, vegetation: { seed: 7, density: 0.02, tipos: ['tree_x'] } };
    const items = scatterVegetation(world);
    // 100×100 m → 10.000 m² × 0.02 = 200 candidatos, menos excluidos (agua/montaña).
    expect(items.length).toBeGreaterThan(50);
    expect(items.length).toBeLessThanOrEqual(200);
    for (const it of items) {
      expect(it.tipo).toBe('tree_x');
      // Nadie plantado en el agua del río (el mapa tiene río a ~0-0.5 m).
      const waterLevel = (world as { water?: { level?: number } }).water?.level;
      if (typeof waterLevel === 'number') {
        expect(it.floor).toBeGreaterThanOrEqual(waterLevel - 0.3);
      }
    }
  });

  it('el proyecto por defecto NO tiene texturas: ningún tipo estará disponible sin subir assets', () => {
    const doc = buildDefaultDoc();
    expect(Object.keys(doc.world.textures ?? {}).length).toBe(0);
    const raw = sampleProject as { world: { textures?: Record<string, unknown> } };
    expect(Object.keys(raw.world.textures ?? {}).length).toBe(0);
  });

  it('mismo seed sobre el mapa real = mismos árboles (determinismo e2e)', () => {
    const doc = buildDefaultDoc();
    const veg = { seed: 7, density: 0.02, tipos: ['tree_x'] };
    const a = scatterVegetation({ ...doc.world, vegetation: veg });
    const b = scatterVegetation({ ...doc.world, vegetation: veg });
    expect(a).toEqual(b);
  });
});
