# MVP_PLAN.md — Demo del entorno vivo (Vertical Slice técnica)

> **Objetivo:** demostrar las capacidades 3D del motor con un **entorno vivo jugable en recorrido libre**: terreno con montañas, agua animada, vegetación procedural, ruinas, ciclo día/noche, niebla y audio ambiente.
> **Decisión (2026-12-15, usuario):** el MVP se **reorienta a demo técnica** — los enemigos/combate/objetivo quedan **aplazados a post-demo** (ver §7). El foco es "dejar en claro las capacidades 3D de lo que estoy haciendo".
> **Protocolo:** T1–T4 en orden; cada fase se marca `realizada` aquí y en `ROADMAP.md §11`, el usuario valida (playtest + recorrido) y solo entonces `validada`.

---

## 1. Definición del MVP (una frase)

> **Un mapa autoral de ~150–200 m con cordillera, un río/lago con agua animada, bosque procedural con cientos de árboles instanciados, ruinas componibles con el editor, hora dorada/amanecer con niebla y capas de audio ambiente — recorrido libre desde el playtest (F5).**

## 2. Decisiones tomadas (recomendaciones adoptadas)

| Pregunta | Decisión |
|---|---|
| ¿Qué plan? | **Reescrito este `MVP_PLAN.md`** (un solo plan crítico); el MVP de combate de la versión anterior queda aplazado (§7). |
| ¿Agua? | **Plano global a nivel**: `world.water { level }` — un plano horizontal translúcido animado (UV scroll) visible donde el terreno queda por debajo del nivel. Barato, visual, y el lecho del río ya está excavado en el mapa por defecto. |
| ¿Vegetación? | **Dispersión procedural por seed en `project.json`** — determinista, reproducible, **cero editor nuevo**; render con **InstancedMesh** de billboards (por fin justifica las técnicas de F10). |
| ¿Enemigos/HUD/objetivo? | **Totalmente fuera** (sin combate, sin HUD, sin Victoria/Derrota). |

## 3. Lo que ya existe y se aprovecha (no se reconstruye)

| Capacidad | Estado |
|---|---|
| Terreno procedural (montañas, texturas por pendiente, esculpido) | ✅ F2.6 |
| Cielo realista: sol/luna, estrellas, **aurora**, sombras PCF, reloj en playtest | ✅ F4.7 |
| Niebla atmosférica por hora | ✅ `render.fog` |
| Audio 3D (río espacial, viento) + música adaptativa | ✅ F4.5 |
| Cámara libre de recorrido (playtest F5) | ✅ |
| El lecho del río ya excavado en el mapa por defecto | ✅ F4+ |

**Lo que falta: agua, vegetación, bloques de ruina y la composición final del mapa.** Nada más.

## 4. Alcance

**Entra:** agua translúcida animada por nivel · vegetación procedural instanciada (árboles/arbustos, seed determinista) · 2–3 bloques de ruina nuevos en el ensamblador de mazmorras (torre, muralla, arco) · autoría del mapa grande en el editor (montañas + río con agua + bosque + ruinas) · dirección de presentación (hora dorada/amanecer, niebla, capas de audio) · revisión de rendimiento (FPS/draw calls — el instancing es obligatorio, no opcional).

**Queda aplazado explícitamente (post-demo):** combate, IA, enemigos, HUD, objetivos y pantallas de fin (el MVP de combate de la v1, §7) · inventario/diálogos/misiones (F6 completo) · Asset Manager completo · Sprite Tool E3–E7 · F7–F11 · Publisher/galería · todo pulido de UI nuevo (congelado) · editor de vegetación (la config vive en `project.json`; si hace falta retocar densidad se edita el JSON/contrato, no se crea UI).

## 5. Cambios de contrato (aditivo, compatible)

```jsonc
// world — OPCIONALES; ausentes = comportamiento actual (sin agua, sin vegetación)
"water": {
  "level": 0.5,            // altura Y del plano de agua (motor: z como altura)
  "opacity": 0.7,          // 0–1
  "tint": "#3b6ea5",       // color del agua
  "scrollSpeed": 0.02      // velocidad de scroll UV
},
"vegetation": {
  "seed": 1234,            // determinista: misma seed = mismo bosque
  "density": 0.02,         // árboles por m²
  "tipos": ["tree_oak", "tree_pine", "bush"],
  "scaleMin": 0.7,
  "scaleMax": 1.4
}
```

- Los `tipos` referencian **claves de textura del proyecto** (`world.textures`) o rutas servidas (`/api/assets/<id>/file`, rutas locales `/assets/...`); un tipo sin textura disponible se ignora (aviso de validador como warning, no error).
- El validador (`contract/`) comprueba tipos/rangos y que las claves existan; el Studio y el server heredan el validador (nadie duplica).
- El **scatter** es puro y determinista: `scatterTerrain(seed, density, tipos, heightAt(x,y))` → posiciones/escalas/tipos; **no coloca vegetación dentro del agua** (por encima de `water.level` con margen) ni sobre pendientes extremas (umbral).

## 6. Arquitectura (invariantes intactas)

- `engine/core/scatter.js` (puro, sin Three): dispersión determinista con el Simplex noise ya existente. Testeable con `node --test`.
- `engine/three/Vegetation.js`: **InstancedMesh** de billboards por tipo (una instancia por árbol, un draw call por tipo), escala/rotación por instancia, `dispose()` en reload.
- `engine/three/SurfaceWater.js`: plano translúcido a `water.level` con UV scroll, sin sombras, `transparent`, tapado por terreno más alto (z-buffer).
- `dungeons/blocks.ts` + `definitions.ts`: 2–3 bloques de ruina (torre, muralla, arco) reutilizando el ensamblador existente.
- `Engine3D.js` SOLO orquesta: monta/desmonta agua y vegetación en `setWorld` (la firma de render ya decide reload barato/caro — agua/vegetación entran en la firma).
- El mapa de demo se autoría con las herramientas existentes (Terreno 7 + Mover + Mazmorras) y se guarda en la nube como siempre.

## 7. Aplazado: el MVP de combate (v1 de este plan)

El plan anterior (M1–M5: contrato de `stats`, `core/combat.js`, `core/ai.js`, objetivo "llegar a la salida", HUD) queda **aplazado a post-demo, no cancelado**: está íntegro en el historial de git (commit `f10d684`, 2026-12-14) y sus ideas siguen válidas — será el siguiente plan tras validar esta demo, si se quiere retomar la validación de gameplay. Nada de su diseño se descarta; solo cambia el orden.

## 8. Fases

### T1 · Agua `✅ Realizada (2026-12-15 — pendiente validación del usuario)`
- [x] `contract/`: `world.water` opcional + validación (level numérico requerido, opacidad 0–1, tint `#rrggbb`, scroll ≥ 0) + `project-schema.d.ts`.
- [x] `engine/three/SurfaceWater.js`: plano translúcido a nivel (MeshLambert — reacciona a las luces de F4.7), textura canvas procedural con UV scroll, `dispose()` en reload.
- [x] Conexión en `Engine3D` (`_setupWater` con firma JSON en load/setWorld/dispose + update del scroll).
- [x] **Vadeo**: `engine/core/water.js` (puro) — bajo el nivel, velocidad al 55 % y gravedad al 35 %; aplicado en `Engine3D.update`.
- [x] **Popover «Agua»**: 3ª pestaña del popover del Cielo (tecla 8) — toggle + nivel + opacidad + color + corriente (decisión de mejora adoptada; el plan original la excluía).
- [x] Studio: `EditableWorld.water` + `EditorState.setWater` + Serializer passthrough + `engine.d.ts`.
- [x] Tests: `test/engine/water.test.js` (contrato acepta/rechaza + factores de vadeo) — motor 211/211.
- [x] Docs: `ENGINE_COMPONENTS.md` (§3.27/3.28 + ejemplo §4), `ARCHITECTURA.md` (contrato), `TOOLS.md` (pestaña Agua).
- Criterio: el río del mapa por defecto lleva agua y se ve viva al girar la hora. ← a validar en el smoke

### T2 · Vegetación `✅ Realizada (2026-12-15 — pendiente validación del usuario)`
- [x] `contract/`: `world.vegetation` opcional (seed entera, density ≥ 0, tipos obligatorios, escala min/max) + warning por textura inexistente + `project-schema.d.ts`.
- [x] `engine/core/scatter.js`: dispersión determinista (LCG por seed) — excluye agua + orilla (0,3 m) y pendientes fuertes (`sectorSlopeAngle` de terrain.js, cacheada por sector; tope 5000).
- [x] `engine/three/Vegetation.js`: **quads cruzados instanciados** (1 draw call por tipo, alphaTest 0.5, DoubleSide, coste por frame ~0).
- [x] Conexión en `Engine3D` (`_setupVegetation` con firma JSON).
- [x] **Pestaña «Vegetación»** en el popover del Entorno (tecla 8) — desviación anunciada del plan: checkbox + densidad + seed + tipos (coma) + escala + contador estimado en vivo.
- [x] Studio: `EditableWorld.vegetation` + `EditorState.setVegetation` + Serializer passthrough + `engine.d.ts`.
- [x] Tests: `test/engine/scatter.test.js` (determinismo, conteo por densidad, exclusión agua/pendiente, contrato) — 9 tests.
- [x] Docs: `ENGINE_COMPONENTS.md` (§3.29/3.30 + ejemplo §4), `ARCHITECTURA.md`, `TOOLS.md` (popover renombrado a "Entorno").
- [x] **Ampliación 2026-12-15 (decisión del usuario): árboles 3D procedurales** — `VEG_SPECIES` en el contrato (`pino`/`roble`/`arbusto` con alturas), geometría por especie con vertex colors + sombras (`castShadow`/`receiveShadow`), `rotY` aleatorio en el scatter; los billboards con textura quedan como modo alternativo. Tests: especie conocida no avisa, desconocida sí.
- Criterio: un bosque de cientos de árboles a FPS completos con 1 draw call por tipo. ← a validar en el smoke

### T3 · Ruinas y nivel de demo `⏳ Pendiente`
- [ ] 2–3 bloques de ruina en `dungeons/` (torre, muralla, arco) con test del ensamblador.
- [ ] Autoría del mapa: cordillera con la herramienta Terreno, río/lago con agua, bosque con vegetación, ruinas colocadas, ruta de recorrido pensada (inicio → valle → río → ruinas).
- [ ] Guardado del nivel en la nube (proyecto propio de la demo).
- Criterio: el mapa se recorre de principio a fin y "cuenta algo".

### T4 · Presentación y revisión `⏳ Pendiente`
- [ ] Dirección de luz: hora dorada/amanecer guardada en el proyecto, niebla en valle.
- [ ] Capas de audio: viento base, río espacial, aves de ambiente, música de intensidad baja.
- [ ] Recorrido completo jugable; revisión de FPS/draw calls (los instancing ya aplicados) y ajustes.
- [ ] Smoke final del usuario → **valida la demo** (cierra el HITO-técnico).
- Criterio: la demo convence a su público de las capacidades 3D del motor.

## 9. Riesgos

1. **Rendimiento de la vegetación** → instancing obligatorio y scatter excluye zonas caras; densidad configurable en el contrato (bajar es gratis).
2. **El agua simple puede verse plana** → UV scroll + tint + reflejo de niebla falsa; si no convence en el smoke, se itera el shader ANTES de pasar a T2 (no se acumula deuda visual).
3. **Ruinas de billboards/sectores pueden verse "carpetas"** → las ruinas van de sectores (volumen real: torres/muros con portal y sombras), no de sprites planos.
4. **Esta demo no valida "diversión"** → consciente y aceptado; el combate queda aplazado (§7), no cancelado.
5. **Arte/vegetación con assets de Daggerfall** → aceptable en local; publicar sigue bloqueado hasta arte propio/licenciado.
6. **BD sin backup** → `pg_dump` diario (5 líneas) antes de T1; barato y evita repetir la pérdida de `iliac_engine`.

## 10. Fuera de alcance (duro)

Combate, IA, enemigos, HUD, objetivos y pantallas de fin (§7 aplazado) · editor de vegetación/agua (config por contrato) · Asset Manager · E3–E7 · F6 completo, F7–F11 · Publisher · cualquier pulido de UI nuevo.

## 11. Verificación por fase

```bash
npm run test:engine && npm run studio:test && npm run studio:typecheck && npm run studio:build
```
+ smoke visual del playtest por fase (el usuario). Server sin cambios (solo hereda el validador del contrato).
