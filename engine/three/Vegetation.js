/**
 * three/Vegetation.js — vegetación para `world.vegetation` (MVP T2).
 *
 * Resolución por tipo (en este orden):
 *  1. **Textura con imagen** (clave de `world.textures`) → billboards: quads
 *     cruzados en X, DoubleSide, alphaTest (arte del usuario; retro).
 *  2. **Especie 3D procedural** (VEG_SPECIES del contrato: pino/roble/arbusto)
 *     → geometría fusionada con **vertex colors**, InstancedMesh por especie
 *     (1 draw call) y **castShadow/receiveShadow** — árboles 3D reales que
 *     proyectan sombra con el ciclo día/noche de F4.7.
 *  3. Lo demás se ignora (el contrato avisa con warning).
 *
 * Cada tipo = 1 InstancedMesh; la geometría es estática (coste por frame ~0).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { VEG_SPECIES } from '../../contract/project-schema.js';

/** Altura base de un billboard (cuando el tipo es una textura). */
const BASE_HEIGHT = 2.5;

/** Pinta un color de vértice uniforme en una geometría (para fusionar partes). */
function paintColor(geo, hex) {
  const color = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/** Fusiona partes (todas a no-indexado, con color) en una sola geometría. */
function mergeParts(parts) {
  return mergeGeometries(parts.map((p) => paintColor(p.toNonIndexed(), p.color).clone()));
}

/** Geometrías procedurales por especie (apoyadas en el suelo, base y=0). */
function buildSpeciesGeometry(tipo) {
  const parts = [];
  if (tipo === 'pino') {
    // Tronco + 3 conos apilados (clásico low-poly).
    const trunk = new THREE.CylinderGeometry(0.07, 0.11, 0.9, 6);
    trunk.translate(0, 0.45, 0);
    trunk.color = '#6b4a2f';
    const coneAt = (r, h, y) => {
      const c = new THREE.ConeGeometry(r, h, 7);
      c.translate(0, y, 0);
      c.color = '#3f6b34';
      return c;
    };
    parts.push(trunk, coneAt(0.6, 1.0, 1.3), coneAt(0.45, 0.9, 1.95), coneAt(0.3, 0.8, 2.55));
  } else if (tipo === 'roble') {
    // Tronco + copa de icosaedros desplazados.
    const trunk = new THREE.CylinderGeometry(0.09, 0.13, 1.0, 6);
    trunk.translate(0, 0.5, 0);
    trunk.color = '#6b4a2f';
    const blobAt = (r, x, y, z, hex) => {
      const b = new THREE.IcosahedronGeometry(r, 0);
      b.translate(x, y, z);
      b.color = hex;
      return b;
    };
    parts.push(
      trunk,
      blobAt(0.6, 0, 1.6, 0, '#4a7a3a'),
      blobAt(0.45, 0.32, 1.32, 0.16, '#55863f'),
      blobAt(0.42, -0.3, 1.42, -0.12, '#42703a'),
    );
  } else if (tipo === 'arbusto') {
    const blob = new THREE.IcosahedronGeometry(0.45, 0);
    blob.scale(1, 0.75, 1);
    blob.translate(0, 0.36, 0);
    blob.color = '#4a7a3a';
    parts.push(blob);
  } else {
    return null;
  }
  return mergeParts(parts);
}

export class Vegetation {
  /**
   * @param {Array<{ x, y, floor, tipo, scale, rotY }>} items — salida de `core/scatter.js`.
   * @param {Record<string, THREE.Texture>} textures — diccionario de `loadTextures`.
   */
  constructor(items, textures) {
    this.meshes = [];
    if (!Array.isArray(items) || items.length === 0) return;

    const byTipo = new Map();
    for (const it of items) {
      if (!byTipo.has(it.tipo)) byTipo.set(it.tipo, []);
      byTipo.get(it.tipo).push(it);
    }

    const dummy = new THREE.Object3D();
    for (const [tipo, list] of byTipo) {
      const tex = textures?.[tipo];
      const hasImage = !!tex && !!tex.image && !!tex.image.width;
      const speciesHeight = VEG_SPECIES[tipo];

      let geo;
      let mat;
      let height;
      if (hasImage) {
        // ── Billboard: quads cruzados con la textura del usuario ──
        const aspect = tex.image.width / tex.image.height || 1;
        height = BASE_HEIGHT;
        const quad = new THREE.PlaneGeometry(BASE_HEIGHT * aspect, BASE_HEIGHT);
        quad.translate(0, BASE_HEIGHT / 2, 0);
        geo = mergeGeometries([quad, quad.clone().rotateY(Math.PI / 2)]);
        mat = new THREE.MeshLambertMaterial({
          map: tex,
          transparent: true,
          alphaTest: 0.5,
          side: THREE.DoubleSide,
        });
      } else if (typeof speciesHeight === 'number') {
        // ── Árbol 3D procedural (vertex colors) con sombras ──
        const built = buildSpeciesGeometry(tipo);
        if (!built) continue;
        height = speciesHeight;
        geo = built;
        mat = new THREE.MeshLambertMaterial({ vertexColors: true });
      } else {
        continue; // ni textura ni especie: el contrato ya avisó
      }

      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((it, i) => {
        dummy.position.set(it.x, it.floor + (height * it.scale) / 2, it.y);
        dummy.rotation.set(0, it.rotY ?? 0, 0);
        dummy.scale.setScalar(it.scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      // Los árboles 3D proyectan y reciben sombra (billboards no: son planos).
      if (typeof speciesHeight === 'number') {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
      this.meshes.push(mesh);
    }
  }

  addTo(scene) {
    for (const m of this.meshes) scene.add(m);
  }

  dispose() {
    for (const m of this.meshes) {
      m.geometry.dispose();
      m.material.dispose();
      m.parent?.remove(m);
    }
    this.meshes = [];
  }
}
