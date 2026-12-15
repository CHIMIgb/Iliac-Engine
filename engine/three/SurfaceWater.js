/**
 * three/SurfaceWater.js — plano de agua translúcido a `world.water.level` (MVP T1).
 *
 * Técnica estándar de motores para agua estilizada: **normal map con scroll**
 * sobre material especular. La corriente no mueve manchas de color (eso
 * parpadea): desplaza el normal map, y la iluminación (sol/especular de
 * F4.7) reacciona — los destellos se deslizan y el ojo lee "agua que fluye".
 * El motor usa z como altura → Three: y = level. El terreno más alto tapa el
 * plano por z-buffer (transparent + depthWrite:false); la niebla lo desvanece.
 */
import * as THREE from 'three';

/**
 * Normal map procedural, determinista y con tiling perfecto: heightfield de
 * value-noise en retícula envolvente (3 octavas) → normales por diferencias
 * finitas. Sin assets externos; la misma seed produce siempre la misma agua.
 */
function makeWaterNormalTexture(size = 256) {
  let seed = 11; // LCG determinista
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  // Retículas de value-noise envolventes (el tiling sale gratis al cerrar la retícula).
  const makeGrid = (g) => {
    const arr = new Float32Array(g * g);
    for (let i = 0; i < arr.length; i++) arr[i] = rand() * 2 - 1;
    return { arr, g };
  };
  const grids = [
    { ...makeGrid(8), amp: 1 },
    { ...makeGrid(16), amp: 0.5 },
    { ...makeGrid(32), amp: 0.25 },
  ];
  const smooth = (t) => t * t * (3 - 2 * t); // fade cúbico (como smoothstep)
  // Muestreo bilinear envolvente de una retícula en (x, y) ∈ [0,1)².
  const sampleGrid = (grid, x, y) => {
    const fx = x * grid.g;
    const fy = y * grid.g;
    const x0 = Math.floor(fx) % grid.g;
    const y0 = Math.floor(fy) % grid.g;
    const x1 = (x0 + 1) % grid.g;
    const y1 = (y0 + 1) % grid.g;
    const tx = smooth(fx - Math.floor(fx));
    const ty = smooth(fy - Math.floor(fy));
    const a = grid.arr[y0 * grid.g + x0];
    const b = grid.arr[y0 * grid.g + x1];
    const c = grid.arr[y1 * grid.g + x0];
    const d = grid.arr[y1 * grid.g + x1];
    return (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
  };
  const height = (x, y) => grids.reduce((h, gr) => h + sampleGrid(gr, x, y) * gr.amp, 0);

  // Heightfield + normales por diferencias finitas (envolventes → tiling sin costura).
  const h = new Float32Array(size * size);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      h[py * size + px] = height(px / size, py / size);
    }
  }
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const k = 3.5; // fuerza de las normales (relieve)
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const xm = (px - 1 + size) % size;
      const xp = (px + 1) % size;
      const ym = (py - 1 + size) % size;
      const yp = (py + 1) % size;
      const dx = h[py * size + xp] - h[py * size + xm];
      const dz = h[yp * size + px] - h[ym * size + px];
      // Tangente-space: x→u, y→v, z hacia arriba (convención de Three).
      const inv = 1 / Math.hypot(-dx * k, -dz * k, 1);
      const nx = -dx * k * inv;
      const ny = -dz * k * inv;
      const nz = inv;
      const i = (py * size + px) * 4;
      img.data[i] = (nx * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      img.data[i + 2] = (nz * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14); // ondulación de metros: la escala que lee el ojo
  return tex;
}

export class SurfaceWater {
  constructor(cfg = {}) {
    this.level = cfg.level ?? 0;
    this.scrollSpeed = cfg.scrollSpeed ?? 0.02;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(4000, 4000),
      new THREE.MeshPhongMaterial({
        color: cfg.tint ?? '#3b6ea5',
        transparent: true,
        opacity: cfg.opacity ?? 0.65,
        normalMap: makeWaterNormalTexture(),
        normalScale: new THREE.Vector2(0.35, 0.35), // relieve sutil
        shininess: 90, // brillo especular del sol: los destellos del agua
        specular: new THREE.Color('#667799'),
        depthWrite: false, // el terreno bajo el agua se ve a través del plano
      }),
    );
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.y = this.level; // motor z (altura) → Three y
    this.mesh.renderOrder = 1; // tras el terreno: evita artefactos de orden
  }

  addTo(scene) {
    scene.add(this.mesh);
  }

  /** Deriva de la corriente: desplaza el normal map (la LUZ fluye, no el color). */
  update(dt) {
    const n = this.mesh.material.normalMap;
    if (!n || !this.scrollSpeed) return;
    n.offset.x += this.scrollSpeed * dt;
    n.offset.y += this.scrollSpeed * 0.35 * dt;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.normalMap?.dispose();
    this.mesh.material.dispose();
    this.mesh.parent?.remove(this.mesh);
  }
}
