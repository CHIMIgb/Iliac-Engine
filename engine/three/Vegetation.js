/**
 * three/Vegetation.js — billboards instanciados para `world.vegetation` (MVP T2).
 *
 * Técnica retro de vegetación: **quads cruzados** (dos planos en X) por árbol,
 * agrupados en UN InstancedMesh por tipo → 1 draw call por tipo, sin coste por
 * frame (la geometría es estática; el DoubleSide la ve desde cualquier ángulo).
 * Las texturas salen del diccionario ya cargado por `loadTextures` (pixel art
 * con NearestFilter). Un tipo sin textura cargada se ignora (el contrato ya
 * avisa con warning).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Altura base de un árbol/arbusto en metros, antes de la escala por instancia. */
const BASE_HEIGHT = 2.5;

export class Vegetation {
  /**
   * @param {Array<{ x: number, y: number, floor: number, tipo: string, scale: number }>} items
   *        salida de `core/scatter.js` (determinista).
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
      // Sin imagen cargada (ruta inválida o color plano) → tipo ignorado.
      if (!tex || !tex.image || !tex.image.width) continue;
      const aspect = tex.image.width / tex.image.height || 1;

      // Quads cruzados: dos planos en X, apoyados en el suelo (base en y=0).
      const quad = new THREE.PlaneGeometry(BASE_HEIGHT * aspect, BASE_HEIGHT);
      quad.translate(0, BASE_HEIGHT / 2, 0);
      const geo = mergeGeometries([quad, quad.clone().rotateY(Math.PI / 2)]);

      const mat = new THREE.MeshLambertMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.5, // recorte duro: sin problemas de orden de transparencias
        side: THREE.DoubleSide,
      });

      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((it, i) => {
        dummy.position.set(it.x, it.floor + (BASE_HEIGHT * it.scale) / 2, it.y);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(it.scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      // El scatter cubre todo el mapa: el culling por instancia no existe en
      // Three, así que el mesh completo se cullinga solo contra su bounding.
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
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
