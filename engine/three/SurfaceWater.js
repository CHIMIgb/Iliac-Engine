/**
 * three/SurfaceWater.js — plano de agua translúcido a `world.water.level` (MVP T1).
 *
 * MeshLambertMaterial: reacciona a las luces del motor (sol/luna de F4.7), así
 * el agua se oscurece de noche y se tiñe al amanecer sin lógica nueva. El
 * scroll es una textura procedural en canvas (sin assets externos). El motor
 * usa z como altura → Three: y = level. El terreno más alto tapa el plano por
 * z-buffer (transparent + depthWrite:false); la niebla lo desvanece a lo lejos.
 */
import * as THREE from 'three';

/** Textura de "olas" procedural y determinista: parches claros y oscuros con
 *  contraste suficiente para que el scroll UV se note como corriente. */
function makeWaterTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 128, 128);
  // LCG determinista: misma textura en cada arranque.
  let seed = 7;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  // Parches oscuros (se verán como franjas del color del agua más denso).
  for (let i = 0; i < 26; i++) {
    const x = rand() * 128;
    const y = rand() * 128;
    const r = 8 + rand() * 22;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,0.38)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  // Destellos claros encima (ripples iluminados).
  for (let i = 0; i < 30; i++) {
    const x = rand() * 128;
    const y = rand() * 128;
    const r = 4 + rand() * 12;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10); // ondas de ~10-20 m: la deriva se aprecia a esta escala
  return tex;
}

export class SurfaceWater {
  constructor(cfg = {}) {
    this.level = cfg.level ?? 0;
    this.scrollSpeed = cfg.scrollSpeed ?? 0.02;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(4000, 4000),
      new THREE.MeshLambertMaterial({
        color: cfg.tint ?? '#3b6ea5',
        transparent: true,
        opacity: cfg.opacity ?? 0.65,
        map: makeWaterTexture(),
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

  /** Avanza el scroll UV del agua. dt en segundos. */
  update(dt) {
    const map = this.mesh.material.map;
    if (!map || !this.scrollSpeed) return;
    map.offset.x += this.scrollSpeed * dt;
    map.offset.y += this.scrollSpeed * 0.6 * dt;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.map?.dispose();
    this.mesh.material.dispose();
    this.mesh.parent?.remove(this.mesh);
  }
}
