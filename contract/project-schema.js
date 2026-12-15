export function validateProject(project) {
  const errors = [];
  const warnings = [];

  if (!project || typeof project !== 'object') return finish(errors, 'project.json inválido: debe ser un objeto');

  // Audio (F4.5): project.audio = [{ id, src, bus?, loop?, volume?, spatial?, variations?, layers? }]
  // y project.music = { id, intensity?, bpm? } opcional. Aditivo: sin audio todo sigue válido.
  const AUDIO_BUSES = ['music', 'sfx', 'ambience', 'voice'];
  if (project.audio != null) {
    if (!Array.isArray(project.audio)) {
      errors.push('"project.audio" debe ser un array de definiciones { id, src, bus?, loop?, volume?, spatial? }');
    } else {
      const seen = new Set();
      for (const a of project.audio) {
        if (!a || typeof a !== 'object') { errors.push('"project.audio" contiene una entrada que no es objeto'); continue; }
        if (typeof a.id !== 'string' || !a.id) errors.push('audio: cada definición requiere "id" (string)');
        else if (seen.has(a.id)) errors.push(`audio: id duplicado "${a.id}"`);
        else seen.add(a.id);
        if (typeof a.src !== 'string' || !a.src) errors.push(`audio "${a.id}": requiere "src" (ruta)`);
        if (a.bus != null && !AUDIO_BUSES.includes(a.bus)) errors.push(`audio "${a.id}": "bus" debe ser music|sfx|ambience|voice`);
        if (a.loop != null && typeof a.loop !== 'boolean') errors.push(`audio "${a.id}": "loop" debe ser booleano`);
        if (a.volume != null && !(typeof a.volume === 'number' && a.volume >= 0 && a.volume <= 1)) {
          errors.push(`audio "${a.id}": "volume" debe ser un número 0..1`);
        }
        if (a.spatial != null && typeof a.spatial !== 'object') errors.push(`audio "${a.id}": "spatial" debe ser objeto { x?, y?, z?, follow? }`);
        else if (a.spatial?.follow != null && typeof a.spatial.follow !== 'string') errors.push(`audio "${a.id}": "spatial.follow" debe ser un id de sprite`);
        if (a.variations != null && (!Array.isArray(a.variations) || a.variations.some((s) => typeof s !== 'string'))) {
          errors.push(`audio "${a.id}": "variations" debe ser un array de rutas`);
        }
        if (a.layers != null && (!Array.isArray(a.layers) || a.layers.some((s) => typeof s !== 'string'))) {
          errors.push(`audio "${a.id}": "layers" debe ser un array de rutas (stems)`);
        }
      }
    }
  }

  if (project.music != null) {
    if (typeof project.music !== 'object') {
      errors.push('"project.music" debe ser un objeto { id, intensity?, bpm? }');
    } else {
      if (typeof project.music.id !== 'string' || !project.music.id) errors.push('"project.music.id" requiere un id de audio válido');
      else if (Array.isArray(project.audio) && !project.audio.some((a) => a?.id === project.music.id)) {
        errors.push(`"project.music.id" referencia un audio inexistente "${project.music.id}"`);
      }
      if (project.music.intensity != null && ![0, 1, 2].includes(project.music.intensity)) {
        errors.push('"project.music.intensity" debe ser 0, 1 o 2');
      }
      if (project.music.bpm != null && !(typeof project.music.bpm === 'number' && project.music.bpm > 0)) {
        errors.push('"project.music.bpm" debe ser un número > 0');
      }
    }
  }

  const world = project.world;
  if (!world || typeof world !== 'object') return finish(errors, 'project.json inválido: falta "world"');

  // Cielo lejano (horizonte Daggerfall o cielo realista F4.7)
  //  - classic: { set 0–30, frame? 0–31, base? } (el horizonte/set y la franja)
  //  - realista: { style:'realista', hour? 0–24, dayLengthSec?, shadows?, sunTilt? }
  //  - sin style o style:'classic' = comportamiento clásico (atrás compatible).
  if (world.sky != null) {
    if (typeof world.sky !== 'object') {
      finish(errors, '"world.sky" debe ser un objeto { set, frame?, base? } o { style:"realista", hour? }');
    } else {
      const s = world.sky;
      const style = s.style ?? 'classic';
      if (!['classic', 'realista'].includes(style)) {
        errors.push('"world.sky.style" debe ser "classic" o "realista"');
      } else if (style === 'realista') {
        // hour 0–24: 24 = medianoche (el motor lo normaliza como 0).
        if (s.hour != null && !(typeof s.hour === 'number' && s.hour >= 0 && s.hour <= 24)) {
          errors.push('"world.sky.hour" debe ser un número 0–24');
        }
        // dayLengthSec 0 = reloj manual (solo avanza si > 0).
        if (s.dayLengthSec != null && !(typeof s.dayLengthSec === 'number' && s.dayLengthSec >= 0)) {
          errors.push('"world.sky.dayLengthSec" debe ser un número >= 0 (0 = manual, > 0 = avance automático)');
        }
        if (s.shadows != null && typeof s.shadows !== 'boolean') {
          errors.push('"world.sky.shadows" debe ser booleano');
        }
        if (s.sunTilt != null && !(typeof s.sunTilt === 'number' && s.sunTilt >= 0 && s.sunTilt <= 90)) {
          errors.push('"world.sky.sunTilt" debe ser un número 0–90 (grados de inclinación)');
        }
        // F4.7 ajustes: intensidad del sol, luz lunar nocturna y estrellas.
        if (s.sunIntensity != null && !(typeof s.sunIntensity === 'number' && s.sunIntensity >= 0.1 && s.sunIntensity <= 3)) {
          errors.push('"world.sky.sunIntensity" debe ser un número 0.1–3 (multiplicador del sol)');
        }
        if (s.moonIntensity != null && !(typeof s.moonIntensity === 'number' && s.moonIntensity >= 0 && s.moonIntensity <= 1)) {
          errors.push('"world.sky.moonIntensity" debe ser un número 0–1 (luz lunar nocturna)');
        }
        if (s.stars != null && typeof s.stars !== 'boolean') {
          errors.push('"world.sky.stars" debe ser booleano');
        }
        // F4.7 aurora boreal: toggle y multiplicador de intensidad (0.1–3).
        if (s.aurora != null && typeof s.aurora !== 'boolean') {
          errors.push('"world.sky.aurora" debe ser booleano');
        }
        if (s.auroraIntensity != null && !(typeof s.auroraIntensity === 'number' && s.auroraIntensity >= 0.1 && s.auroraIntensity <= 3)) {
          errors.push('"world.sky.auroraIntensity" debe ser un número 0.1–3 (multiplicador de la aurora)');
        }
        if (s.auroraColor != null && !(typeof s.auroraColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(s.auroraColor))) {
          errors.push('"world.sky.auroraColor" debe ser un color hex "#rrggbb"');
        }
        if (s.set != null || s.frame != null) {
          errors.push('"world.sky" realista no usa set/frame (úsalo solo con style:"classic")');
        }
      } else {
        if (!Number.isInteger(s.set) || s.set < 0 || s.set > 30) errors.push('"world.sky.set" debe ser un entero 0–30');
        if (s.frame != null && (!Number.isInteger(s.frame) || s.frame < 0 || s.frame > 31)) errors.push('"world.sky.frame" debe ser un entero 0–31');
        if (s.base != null && typeof s.base !== 'string') errors.push('"world.sky.base" debe ser una ruta');
        if (s.hour != null || s.dayLengthSec != null || s.shadows != null || s.sunTilt != null ||
            s.sunIntensity != null || s.moonIntensity != null || s.stars != null || s.aurora != null || s.auroraIntensity != null || s.auroraColor != null) {
          errors.push('"world.sky" clásico no usa hour/dayLengthSec/shadows/sunTilt/sunIntensity/moonIntensity/stars/aurora/auroraIntensity/auroraColor (reservados a style:"realista")');
        }
      }
    }
  }

  // Agua (MVP T1): world.water = { level, opacity?, tint?, scrollSpeed? } opcional.
  // Aditivo: sin water no hay plano de agua (comportamiento actual).
  if (world.water != null) {
    if (typeof world.water !== 'object' || Array.isArray(world.water)) {
      errors.push('"world.water" debe ser un objeto { level, opacity?, tint?, scrollSpeed? }');
    } else {
      const w = world.water;
      if (typeof w.level !== 'number' || !Number.isFinite(w.level)) {
        errors.push('"world.water.level" debe ser un número (altura del plano en unidades del motor)');
      }
      if (w.opacity != null && !(typeof w.opacity === 'number' && w.opacity > 0 && w.opacity <= 1)) {
        errors.push('"world.water.opacity" debe ser un número 0–1');
      }
      if (w.tint != null && !(typeof w.tint === 'string' && /^#[0-9a-fA-F]{6}$/.test(w.tint))) {
        errors.push('"world.water.tint" debe ser un color hex "#rrggbb"');
      }
      if (w.scrollSpeed != null && !(typeof w.scrollSpeed === 'number' && w.scrollSpeed >= 0)) {
        errors.push('"world.water.scrollSpeed" debe ser un número >= 0');
      }
    }
  }

  const vertexIds = new Set((world.vertices || []).map((v) => v.id));
  const sectorIds = new Set((world.sectors || []).map((s) => s.id));

  if (!Array.isArray(world.vertices)) {
    finish(errors, '"world.vertices" debe ser un array');
  } else {
    for (const v of world.vertices) {
      if (v.id == null) errors.push(`vértice sin "id" en posición ${JSON.stringify(v)}`);
      if (typeof v.x !== 'number' || typeof v.y !== 'number') {
        errors.push(`vértice "${v.id}" requiere "x" e "y" numéricos`);
      }
    }
  }

  if (!Array.isArray(world.sectors)) {
    finish(errors, '"world.sectors" debe ser un array');
  } else {
    for (const s of world.sectors) {
      if (s.id == null) errors.push('sector sin "id"');
      if (!Array.isArray(s.vertexIds) || s.vertexIds.length < 3) {
        errors.push(`sector "${s.id}" requiere "vertexIds" con al menos 3 vértices`);
      } else {
        for (const vid of s.vertexIds) {
          if (!vertexIds.has(vid)) errors.push(`sector "${s.id}" referencia vértice inexistente "${vid}"`);
        }
      }
      if (!Number.isFinite(s.floorH) && typeof s.floorH !== 'object') {
        warnings.push(`sector "${s.id}" sin "floorH" numérico (usará 0)`);
      }
    }
  }

  if (Array.isArray(world.walls)) {
    for (const w of world.walls) {
      if (w.a == null || w.b == null || w.sectorFront == null) {
        errors.push(`pared "${w.id || '(sin id)'}" requiere "a", "b" y "sectorFront"`);
      } else {
        if (!vertexIds.has(w.a)) errors.push(`pared "${w.id}" referencia vértice inexistente "${w.a}"`);
        if (!vertexIds.has(w.b)) errors.push(`pared "${w.id}" referencia vértice inexistente "${w.b}"`);
        if (!sectorIds.has(w.sectorFront)) errors.push(`pared "${w.id}" referencia sector inexistente "${w.sectorFront}"`);
        if (w.sectorBack && !sectorIds.has(w.sectorBack)) {
          errors.push(`pared "${w.id}" referencia sector inexistente "${w.sectorBack}"`);
        }
      }
    }
  } else {
    warnings.push('"world.walls" ausente; no habrá colisión de paredes');
  }

  // Animaciones de sprites (F5): world.spriteAnims = { [id]: { frames[], fps?, loop? } }.
  // Contrato (SPRITE_TOOL_PLAN §6): cada anim exige ≥2 frames que existen en
  // world.textures; fps > 0; loop booleano. Aditivo: sin spriteAnims todo sigue válido.
  // Vegetación (MVP T2): world.vegetation = { seed?, density?, tipos[], scaleMin?, scaleMax? }.
  // Aditivo: sin vegetation no hay árboles (comportamiento actual).
  const texKeys = new Set(Object.keys(world.textures || {}));
  if (world.spriteAnims != null) {
    if (typeof world.spriteAnims !== 'object' || Array.isArray(world.spriteAnims)) {
      errors.push('"world.spriteAnims" debe ser un objeto { [id]: { frames, fps?, loop? } }');
    } else {
      for (const [animId, anim] of Object.entries(world.spriteAnims)) {
        if (!anim || typeof anim !== 'object') {
          errors.push(`spriteAnims "${animId}": debe ser un objeto { frames, fps?, loop? }`);
          continue;
        }
        if (!Array.isArray(anim.frames) || anim.frames.length < 2) {
          errors.push(`spriteAnims "${animId}": "frames" debe ser un array con al menos 2 texturas`);
        } else {
          for (const [i, f] of anim.frames.entries()) {
            if (typeof f !== 'string' || !texKeys.has(f)) {
              errors.push(`spriteAnims "${animId}": frame ${i} ("${String(f)}") no existe en world.textures`);
            }
          }
        }
        if (anim.fps != null && !(typeof anim.fps === 'number' && anim.fps > 0)) {
          errors.push(`spriteAnims "${animId}": "fps" debe ser un número > 0`);
        }
        if (anim.loop != null && typeof anim.loop !== 'boolean') {
          errors.push(`spriteAnims "${animId}": "loop" debe ser booleano`);
        }
      }
    }
  }

  // Sprites con `anim` que referencia una animación inexistente → error.
  if (Array.isArray(world.sprites)) {
    for (const s of world.sprites) {
      if (s.anim != null && (!world.spriteAnims || !world.spriteAnims[s.anim])) {
        errors.push(`sprite "${s.id || '(sin id)'}" referencia animación inexistente "${String(s.anim)}"`);
      }
    }
  }

  // Vegetación (MVP T2): world.vegetation = { seed?, density?, tipos, scaleMin?, scaleMax? }.
  // Aditivo: sin vegetation no hay árboles (comportamiento actual).
  if (world.vegetation != null) {
    if (typeof world.vegetation !== 'object' || Array.isArray(world.vegetation)) {
      errors.push('"world.vegetation" debe ser un objeto { seed?, density?, tipos, scaleMin?, scaleMax? }');
    } else {
      const vg = world.vegetation;
      if (!Array.isArray(vg.tipos) || vg.tipos.length === 0 || vg.tipos.some((t) => typeof t !== 'string')) {
        errors.push('"world.vegetation.tipos" debe ser un array con al menos una clave de textura');
      } else {
        // Cada tipo debe ser textura del proyecto O especie 3D procedural;
        // lo demás = warning (el render lo ignora), nunca error.
        for (const t of vg.tipos) {
          if (!texKeys.has(t) && VEG_SPECIES[t] == null) {
            warnings.push(`"world.vegetation.tipos": "${t}" no es textura del proyecto ni especie conocida (se ignora)`);
          }
        }
      }
      if (vg.seed != null && !Number.isInteger(vg.seed)) {
        errors.push('"world.vegetation.seed" debe ser un entero (determinismo del scatter)');
      }
      if (vg.density != null && !(typeof vg.density === 'number' && vg.density >= 0)) {
        errors.push('"world.vegetation.density" debe ser un número >= 0 (árboles por m²)');
      }
      if (vg.scaleMin != null && !(typeof vg.scaleMin === 'number' && vg.scaleMin > 0)) {
        errors.push('"world.vegetation.scaleMin" debe ser un número > 0');
      }
      if (vg.scaleMax != null && !(typeof vg.scaleMax === 'number' && vg.scaleMax > 0)) {
        errors.push('"world.vegetation.scaleMax" debe ser un número > 0');
      }
      if (typeof vg.scaleMin === 'number' && typeof vg.scaleMax === 'number' && vg.scaleMax < vg.scaleMin) {
        errors.push('"world.vegetation.scaleMax" debe ser >= scaleMin');
      }
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

/**
 * Especies de vegetación 3D procedural (MVP T2, ampliación 2026-12-15):
 * nombre → altura base en metros (el render genera la geometría; aquí vive
 * el vocabulario ÚNICO que comparten validador, motor y editor).
 */
export const VEG_SPECIES = { pino: 3.0, roble: 2.4, arbusto: 1.0 };

function finish(errors, msg) {
  if (!errors.includes(msg)) errors.push(msg);
  return { valid: errors.length === 0, errors, warnings: [] };
}
