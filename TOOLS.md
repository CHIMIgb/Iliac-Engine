# TOOLS.md — Herramientas del Studio

Cómo funcionan las herramientas de edición de RayCast Studio. Documento de referencia: **las herramientas escriben datos (`project.json`), el motor los lee** — ninguna llamada va del motor al Studio.

- Ubicación del código: `studio/src/tools/` (lógica), `studio/src/viewport/` (pintado/picking), `engine/` (solo datos y render).
- Teclas 1–7 seleccionan herramienta; **tecla 8 = popover del Cielo**; **tecla 9 = popover de Audio (MVP: bucles de ambiente)**; `Ctrl+Shift+O` = **Mis proyectos** (C5e); `Delete` elimina la selección; el clic en vacío deja orbitar la cámara.

## Cámara del viewport

| Control | Acción |
|---|---|
| `W A S D` | Desplazar (pan) en el plano |
| `Q` / `E` | Bajar / subir la altura de cámara |
| Rueda | Zoom |
| Arrastre en vacío | Orbitar |
 | `Playtest` (toolbar) / `F5` | Primera persona (WASD + ratón capturado); `Tab` o `Playtest` de nuevo vuelven al editor |

Undo/redo: **pendiente** (botón en toolbar, stack de snapshots ya preparado en `EditorState.snapshot()`).

---

## 1 · Seleccionar (tecla 1)

Clic para seleccionar vértices, paredes, sectores o sprites (hover = resaltado amarillo; selección visible). Con `Shift`, selección múltiple. Sin objetos: clic en vacío = cámara. `Delete` elimina lo seleccionado (las paredes de borde de un sector borrado se limpian con él).

## 2 · Vértices — dibujar sala (tecla 2)

Cada clic en el suelo coloca un punto (snap a la grilla de 1 m) y lo añade al polígono; clic sobre el **primer punto** con ≥3 vértices cierra la sala: se ordena el anillo, se crean las paredes de borde y, si otro sector comparte una arista, esa pared nace como **portal** (transitable). Clic en un vértice existente lo reutiliza en el trazado. El polígono en construcción se ve como línea con puntos.

## 3 · Mover (tecla 3)

Arrastre rígido de CUALQUIER cosa: vértice (él solo), pared (sus 2 extremos), sector (todo su polígono), sprite (por su posición). `Shift` suma objetos a la selección antes de arrastrar. Snap al grid durante el arrastre (delta sobre las posiciones originales, no acumulativo).

**Terrenos:** capturar cualquier vértice o celda de una colocación mueve **todos** los vértices de esa colocación (`collectTranslateTargets` detecta el namespace `terr_<gen>_`): el terreno se desplaza entero como una pieza.

## 4 · Paredes (tecla 4)

Clic en un vértice = extremo A; clic en otro = extremo B y se crea la pared. Requiere apoyo: el punto intermedio del clic debe estar dentro de un sector (`sectorFront`). Si dos sectores comparten la arista, se detecta sola como `sectorBack` (portal). No permite pared duplicada ni degenerate (A=B).

## 5 · Alturas (tecla 5)

Clic selecciona el sector bajo el cursor; la **rueda** ajusta alturas con paso 0,25 m:
- Rueda normal → **techo** (`ceilH`).
- `Shift` + rueda → **piso** (`floorH`).

Clamp: piso mínimo 2 m de hueco, techo máximo 60 m (`clampFloorCeil`). Solo sectores; **no usar con terrenos** (los sectores de terreno tienen `floorH` array — el pincel de la tecla 7 es su herramienta; pendiente el guard de la idea 5b).

## 6 · Entidades (tecla 6)

Al igual que Terreno, el icono abre un **picker** (categorías del catálogo `entityCatalog`). Con tipo activo, cada clic en el suelo coloca un sprite-entidad (textura del catálogo o `sprite_blue` si falta). Clic sobre una entidad existente la agarra para moverla (arrastre con snap).

---

## 7 · Terreno (tecla 7) — el sistema completo

El icono abre el **popover de Terreno** con cuatro parámetros y tres modos. Estado: `ToolManager.{activeTerrainSize, terrainCell, brushSpeed, brushRadius, terrainMode}`.

### Formato de los datos

Un terreno es una **grilla de celdas de `cell` metros que comparten vértices**, cada celda es un sector con `floorH` como array de 4 alturas (por vértice) — el mismo formato que `engine/core/terrain.js`. `ceilH: 50` (cielo alto), sin paredes, `floorTex: grass`.

Ids con namespace por colocación (la idea 4 garantiza que nunca se solapan):
- vértices `terr_<gen>_v{col}_{fila}`, sectores `terr_<gen>_s{col}_{fila}`
- `<gen>` viene del primer vértice generado → único por colocación.
- El prefijo `terr_` es lo que usan pincel, oclusión, adyacencia y Mover para distinguir terreno de salas/mazmorras.

Parámetros del popover:
- **Tamaño (m)**: 8–64, paso 0,5 (idea 2). Se muestra en vivo el nº de sectores (celdas²); aviso de peso ("pesado: sube la celda") pasado de 8192.
- **Celda (m)**: 0,5–2, paso 0,25, clampeada dentro de `placeTerrainAt` (idea 1). Celda grande = terreno más ligero y menos suave; pequeña = curva casi continua.
- **Fuerza (m/s)**: velocidad del pincel (0,1–20) — los metros que sube/baja el terreno POR SEGUNDO bajo el cursor. Frame-independiente (`velocidad·dt`).
- **Radio (m)**: tamaño del pincel (0,5–20) — solo los vértices a menos de `radio` del cursor se mueven.

Modos (botones): **Colocar / Elevar / Hundir**.

### Colocar (modo "Colocar")

Clic en la grilla: `resolveTerrainPlacement()` comprueba las huellas rectangulares de los terrenos existentes (`terrainFootprints`); si solaparía, **desliza el terreno al borde más cercano al clic** (pegado, nunca encima; hasta 8 saltos; toast "Colocado ADYACENTE"). Sin lado libre → no coloca y avisa. El suelo nace elevado a la base del sector bajo el clic (0 si es vacío).

### Moldear (⬆ / ⬇) — el pincel

1. **Clic** sobre un terreno (`findSectorAt` cae en una celda `terr_*`) → inicia `moldearGrab` con la **dirección fija del modo** (Elevar SIEMPRE sube, Hundir SIEMPRE baja; mover el ratón no invierte nada). Sin salto instantáneo.
2. **Cada frame**, el viewport llama a `ToolManager.update(dt, ctx)` → `sculptTerrainAt(state, cursorX, cursorZ, ±Fuerza·dt, Radio)`:
   - para cada vértice de terreno dentro del radio, `altura += delta·falloff` con decaimiento cosenoidal (1 en el centro → 0 en el borde);
   - cada vértice compartido se escribe con el MISMO valor en las hasta 4 celdas que lo referencian → malla estanca, sin grietas;
   - clamp por vértice (`clampFloorCeil`); fuera del radio nada cambia.
3. **Mover el ratón** desplaza el centro del pincel; sueltas (`onPointerUp`) → se apaga.
4. La statusbar muestra en vivo la altura del vértice más cercano al cursor (`Terreno: X m`).

### Vértices solo-visibles

`hiddenTerrainVertices()` oculta en overlay y picking **todos los vértices interiores** de cada grilla: el editor solo marca las **4 esquinas** de cada terreno (los interiores existen para el pincel). Los terrenos además no interfieren con el resto de herramientas.

---

## 8 · Entorno — cielo Daggerfall/realista, agua y vegetación (tecla 8)

El popover del **Entorno** tiene **cuatro pestañas: «Clásico», «Realista», «Agua» y «Vegetación»** (la tercera y cuarta, MVP T1/T2).

### Pestaña «Clásico» — telón Daggerfall (comportamiento histórico intacto)

`world.sky: { set: 0–30, frame?: 0–31, base?: '/sky/' }` (opcional; ausente = fondo de color).
- **`set`** = carpeta `SKY00–SKY30`: el **horizonte/escenario** (paisaje distinto en cada carpeta).
- **`frame`** = franja del día **0–31** dentro de esa carpeta (`0-{frame}.PNG` de la capa 0): cambia la iluminación/hora del mismo horizonte.

`engine/core/sky.js`: `SKY_SETS`, `SKY_FRAMES`, `skyFrameLabel()`.

**Cómo funciona (engine/three/SkySystem.js)** — telón 2D, NO skybox 3D (como el de 1996): una imagen plana siempre de frente a la cámara, fija al girar el yaw; `set` elige carpeta, `frame` la franja (independientes); Y-shear por UV (el horizonte se clava al borde inferior al levantar la vista); sin z-test, dibujado primero (renderOrder -3) → la geometría lo tapa.

**Assets no versionados:** `studio/` → `npm run setup:sky` (copia `assets/.../The Sky/` a `studio/public/sky/`).

### Pestaña «Realista» — cielo 3D con sol, luna y sombras (F4.7)

`world.sky: { style: 'realista', hour?: 0-24, dayLengthSec?: >0, shadows?: bool, sunTilt?: 0-90, sunIntensity?: 0.1-3, moonIntensity?: 0-1, stars?: bool, aurora?: bool, auroraIntensity?: 0.1-3, auroraColor?: '#rrggbb' }`

### Pestaña «Agua» — plano translúcido (MVP T1)

Escribe `world.water = { level, opacity?, tint?, scrollSpeed? }` en el documento (ortogonal al estilo del cielo; el reload en vivo lo repinta):

- **«Agua en el mundo»** (checkbox): activa el agua con defaults (`level 0.5`, opacidad 0.65, tint `#3b6ea5`, scroll 0.02) o la retira (`setWater(null)`).
- **Nivel** (número, unidades del motor): altura del plano translúcido. El río del mapa por defecto vive a ~0–0,5 m; el agua aparece donde el terreno queda por debajo del nivel.
- **Opacidad** (slider 0,05–1) y **Color** (picker nativo): tinte del agua; usa `MeshLambertMaterial`, así que reacciona a las luces del cielo realista (se oscurece de noche).
- **Velocidad de la corriente** (número ≥ 0): desplaza el **normal map** del agua — la iluminación/especular fluye sobre la superficie (técnica estándar de motores; no mueve manchas de color).
- **Vadeo**: con los pies bajo el nivel, el jugador va a 55 % de velocidad y la caída se amortigua al 35 % (`engine/core/water.js` — sin natación; el río de la demo es poco profundo).

### Pestaña «Vegetación» — scatter procedural (MVP T2)

Escribe `world.vegetation = { seed?, density?, tipos, scaleMin?, scaleMax? }` (ortogonal al cielo y al agua; el reload la repinta en vivo):

- **«Vegetación en el mundo»** (checkbox): activa el scatter con defaults (seed 1, densidad 0.01 árboles/m², escala 0.8–1.3) o lo retira.
- **Densidad** (árboles por m² del bounding box del mapa) y **Semilla**: la seed hace el bosque **determinista** (misma seed = mismos árboles); un contador `≈ N instancias` muestra el volumen estimado en vivo.
- **Tipos**: claves de `world.textures` (separadas por coma, con autocompletado) **o especies 3D procedurales**: `pino`, `roble`, `arbusto` — árboles 3D generados por el motor con **sombras reales** (reaccionan al ciclo día/noche). Un tipo que no sea textura ni especie se ignora con aviso.
- **Escala min/max**: variación de tamaño por instancia.
- Reglas del scatter (`core/scatter.js`): no planta **en ni junto al agua** (margen 0,3 m) ni en **pendientes fuertes** (>36°); render con **instancing** — 1 draw call por tipo; los billboards (textura) quedan planos, las especies son 3D.
- **`hour`** — hora del día (float); el slider del popover la mueve con etiqueta HH:MM.
- **`dayLengthSec`** — duración de un día solar completo en segundos; si está presente el reloj **avanza solo durante el playtest** (el editor queda fijo). Ausente/0 = hora manual.
- **`shadows`** — sombras del sol: `DirectionalLight.castShadow` con `shadowMap` PCF 2048, caja ortográfica de 60 m que sigue al jugador. Al apagarlas sube FPS.
- **`sunTilt`** — inclinación del eje de rotación (23.5° por defecto, como la eclíptica real).
- **`sunIntensity`** — multiplicador de la intensidad del sol (0.85 por defecto = un poco atenuado sobre la curva base; 0.1–3 en el slider).
- **`moonIntensity`** — luz lunar nocturna 0–1 (0.55 por defecto). La luna (anti-solar) tiene su propia `DirectionalLight` fría, sin sombras, que solo ilumina de noche.
- **`stars`** — true = estrellas visibles de noche (default true).
- **`aurora`** — true = aurora boreal visible de noche (default true). Cortina de luz en el **polo norte del mundo** (-Z del espacio Three): la paleta natural verde→cian→violeta se mezcla al 65 % con `auroraColor`.
- **`auroraIntensity`** — multiplicador de la intensidad de la aurora (1 por defecto; 0.1–3 en el slider).
- **`auroraColor`** — color de la aurora en hex `'#rrggbb'` (default `'#7dffb0'`, el verde natural). Con la ganancia elevada, la cortina baja casi hasta el horizonte norte y se ve bien marcada. Es también el color de la **luz que desprende**: su `DirectionalLight` (sin sombras, ×0.3 sobre `auroraIntensity`) tiñe el ambiente nocturno norteño del color elegido.

**Cómo funciona (F4.7):**
- `engine/core/daylight.js` (lógica pura, sin Three): `sunDirection`/`moonDirection` (la luna es el anti-sol), `paletteFor` (curvas de color/intensidad de sol, ambiente, cielo y **niebla**), `advanceHour` (día solar), `hourLabel`. El factor noche `night` es una **curva en S de 16° de crepúsculo** (≈ 1 h real): la luna, las estrellas y la aurora aparecen poco a poco al anochecer, sin golpes.
- `engine/three/SunSystem.js`: shader atmosférico oficial de Three (`three/addons/objects/Sky.js`) → atardeceres por dispersión Rayleigh; discos de **sol y luna** visibles (sprites opacos con alphaTest, `depthTest:false` + `renderOrder` negativo → se pintan DETRÁS del mundo: nunca se cuelan en interiores); **estrellas** (Points que se encienden de noche); **aurora boreal** (domo interior BackSide con `ShaderMaterial` GLSL procedural — adaptación del Shadertoy «Auroras» de nimitz: ray-march con ruido triangular de 5 octavas; **blending aditivo** + `depthTest:true` → translúcida y oculta tras los muros, visible a través de ventanas; máscara polar en -Z = polo norte de canto hasta el horizonte; paleta natural mezclada 65 % con `auroraColor` vía uniform `uColor`); dos `DirectionalLight` (sol con sombras + luna nocturna) + `HemisphereLight`.
- Interiores: si el sector del jugador tiene techo real (`ceilTex !== 'sky'`) el sol baja a ×0.25 y el ambiente sube — Daggerfall-style, sin lightmapping.
- `Engine3D._setupSun()` (firma por `sunSignature`); el reloj avanza en `update()`; **los ajustes sol/luna/estrellas/aurora se aplican EN CALIENTE vía `setWorld`** (sin reconstruir el sistema); `Renderer3D` activa/desactiva sombras y tiñe la niebla con la hora.
- **Brújula HUD** (`engine/three/CompassOverlay.js`): **cinta de rumbo horizontal** (heading tape) centrada abajo del juego — marcas cada 5° (N/E/S/O destacados, números cada 30°), marcador central, se desliza con el rumbo del jugador (`headingDeg`): norte = 0°, y el norte del mundo coincide con el polo de la aurora. La dibuja el motor; la activa `Engine3D.setCompass(on, container?)` (el Studio la enciende al entrar en playtest anclada al viewport).
- **Luz de la aurora**: la cortina desprende su propio resplandor nocturno — una `DirectionalLight` (sin sombras) del color de `auroraColor`, intensidad `night × aurora × auroraIntensity × 0.3`, atenuada en interiores como sol/luna. La luz se ancla a la cámara en la **bóveda celeste lejana** (500 u, como el sol): las direccionales no renderizan su posición, así que no hay ningún punto de origen visible al mirar al cielo.

**UI (tecla 8):** pestaña Realista = slider **Hora 0–24** (+ HH:MM), select **Avance del día** (Fijo / 10′ / 20′ / 60′), checkbox **Sombras del sol**, input **Inclinación solar (0–90°)**, slider **Intensidad del sol (×0.1–3)**, slider **Luz de la luna (0–100%)**, checkbox **Estrellas de noche**, checkbox **Aurora boreal**, slider **Intensidad aurora (×0.1–3)**, input **Color aurora** (picker nativo + etiqueta hex). Todo escribe `doc.setSky`. Cambiar de pestaña conserva los datos del otro estilo.

> **Retirado:** la herramienta «Pantalla» (tecla 9, resolución interna del playtest) y el efecto CRT existieron y se eliminaron por decisión del usuario: el editor vuelve a render nativo a pantalla completa. La tecla **9** se reasignó a Audio.

---

## 9 · Audio — herramienta de sonido (tecla 9)

Escribe `project.audio[]` y `project.music`. **El Studio arranca SIN audio precargado** (el mapa por defecto `doc.audio = []`): todo sonido se añade desde aquí. **MVP actual: solo AMBIENTE** (bucles `bus:'ambience'`, `loop:true`). Música, NPC y acciones quedan **documentados y pendientes de editor** (el motor ya los consume de datos: `layers` para stems, `spatial.follow` para bucles de NPC, `variations` para SFX).

**Popover** (icono `volume-2`): lista de ambientes, cada uno con `ruta · volumen · Probar · Cambiar · ×`; botones «Añadir sonidos» y «Cargar sonidos». Modal compacta (260–340 px): las rutas largas se truncan con puntos suspensivos (tooltip = ruta completa). **Nunca hay un archivo seleccionado por defecto.**

- **Añadir sonidos**: abre el diálogo del sistema para elegir el audio que se añade como ambiente. El archivo se sube a la API (`POST /api/assets`, tipo `audio`) si no estaba (dedupe por hash: re-elegir el mismo archivo no duplica nada). El def guarda la URL servida `/api/assets/<id>/file` (pública — el motor la carga sin sesión). **C5c: requiere sesión** (sin ella: toast + modal de Cuenta).
- **Cambiar** (por fila): mismo diálogo, sube a la API y cambia el audio de ese ambiente.
- **Cargar sonidos**: abre el explorador de archivos (`<input type="file" multiple>`) y sube cada audio a la API de assets (`POST /api/assets`, sesión obligatoria, dedupe por hash). La lista de audios de la cuenta se obtiene con `GET /api/assets?tipo=audio`. Formatos: wav, mp3, mp4, ogg, oga, flac, m4a, aac, webm. Máx. 20 MB por archivo. Los audios que ya no están en la cuenta se marcan en rojo en el popover.
- **Eliminar** (`×`): quita el ambiente y **la modal permanece abierta** (`stopPropagation` para que el clic no llegue al cierre por clic-fuera).
- **Preview**: «Probar» instancia un `AudioEngine` efímero del motor y suena 3 s (el clic es el gesto que desbloquea el autoplay) → cero lógica de audio duplicada en el Studio.
- **Ciclo en playtest**: al entrar (`F5`/Playtest) `EditorViewport` llama `engine.resumeAudio()` → los `loop:true` arrancan en bucle; al salir, `engine.stopAudio()` (`AudioEngine.halt()`) los calla y el siguiente `resume()` los re-crea. Sin `audio[]` en el proyecto, todo es no-op (el audio es **opcional y nunca rompe el frame**).

Seters en `EditorState`: `addAudioDef` (id `audio_<n>` único) · `updateAudioDef` (fusión parcial) · `removeAudioDef` (si era la pista de `doc.music`, la retira) · `setMusic`. Todos `notify()` → reload → `Engine3D._setupAudio()` por firma.

---

## Sprites — Sprite Tool (botón de toolbar, sin tecla)

Modal con 4 pasos + 2 bibliotecas (`STEPS = ['1 · Cargar', '2 · Cortar', '3 · Animar', 'Biblioteca', 'Mis Sprites']`):

- **1 · Cargar**: sube una hoja PNG (o WebP) → `PixelImage` en memoria (no destructivo). Permite la hoja (modo cortar) **y** PNGs sueltos («Añadir frames desde archivo…», Fase C) que sobreviven al re-corte.
- **2 · Cortar**: Auto (detecta cajas por transparencia, components conexas; sliders `minPixels`/`gapTolerance` + trim) o Manual (grilla cols×rows con spacing y trailing empty). Preview numerado en vivo; recorte a `<canvas>` → frames en memoria (`textureKeyFor(assetId,i)`).
- **3 · Animar**: plantilla idle/walk/attack/death, arrastrar frames entre anims, quitar/añadir frames, preview ▶/⏸ (fps/loop), **espejo** de animaciones (`${name}_mirror`), **Generar anim desde frames sueltos**. «Guardar en el proyecto» sube los frames a la API (`POST /api/assets`, tipo `sprite`, sesión obligatoria) y fusiona texturas + animaciones en el documento (`doc.setWorldTextures` + `setSpriteAnims` + `saveCurrent`).
- **Biblioteca** (Fase D, solo lectura con acción de borrado desde la Fase G): animaciones guardadas del **proyecto** (texturas + `spriteAnims` reales, jamás mocks — el proyecto inicial arranca vacío). Cards con mini-thumbs, «Asignar a sprite…» (D4), «Cargar al animador» (D5, reconstruye y salta al Paso 3) y **«Eliminar»** (Fase G, icono papelera: borra la animación del proyecto **y los sprites del mundo que la usaban**, más sus texturas huérfanas — con confirmación; de ahí salieron los residuos de mocks antiguos `guard_idle`/`wolf_idle`/`potion_idle`). Botón **Refrescar** (`refresh-cw`) para repintar sin cambiar de tab.
- **Mis Sprites** (Fase F, solo lectura): **sprites físicos de la cuenta** vía `GET /api/assets?tipo=sprite` — los PNG individuales que has subido (cada frame guardado del Paso 3). Cards con thumb (URL pública del blob), «Cargar al animador» (reconstruye el frame y salta al Paso 3) y **«Eliminar»** (borra el asset de la cuenta con confirmación — ⚠️ los proyectos que lo usen pierden esa textura). Requiere sesión: si no la hay, la tab muestra su estado de error.
- **Asignar anim a una ENTIDAD (Fase E, corregida 2026-09-18)**: las animaciones viven sobre entidades colocadas, nunca sobre sprites sueltos. Flujo: (1) coloca la entidad con la herramienta **Entidades** (el tamaño y la colisión vienen del catálogo); (2) en la Sprite Tool → **Biblioteca**, el select lista las **entidades del mundo por nombre** (ej. «Lobo (sp_x)») y solo las **visibles en el viewport actual** (frustum de cámara vía `tools/visibility.ts` → `EditorViewport.spriteIdsInView`; con ≥9 opciones el select se convierte en listbox con scroll); (3) botón **«Asignar a entidad»** (`assignEntityAnim`): la entidad adopta la anim por completo — escribe `sprite.anim`, cambia su textura al **primer frame** de la anim y ajusta `sprite.scale` a la **altura de su caja de colisión** (`collisionBox.h`) para que el billboard se adapte equitativamente a su tamaño en el viewport y en el playtest. El reload en vivo del viewport detecta el cambio de sprite y **reconstruye el billboard** (`WorldMesh.applyHeightsIfOnlyChange` exige rebuild si cambió `anim`/`tex`/`scale`/`pos` — corrección 2026-09-18: antes el camino barato solo miraba alturas y el sprite animado nunca se materializaba; en el playtest la entidad «desaparecía» porque solo se veía su caja de edición, que en modo juego se oculta). En el Paso 3, «Asignar anim activa» usa el mismo puente, pero **exige la anim guardada en el proyecto**: si la anim activa aún no se guardó (Paso 3 → Guardar), avisa con un toast y no asigna nada — escribir un `sprite.anim` fantasma dejaba el proyecto inválido (`contract/project-schema.js` l.204) y `scheduleReload` abortaba sin recargar el viewport (bug 2026-09-18: "solo una entidad mostraba su sprite"). Si no hay entidades en el mundo, la Biblioteca lo indica y remite a la herramienta Entidades. El antiguo flujo de «Colocar en el mundo ▾» (sprites nuevos desde la Sprite Tool, E1/E2) se **revirtió** por directiva del usuario.

Los datos viven SOLO en el proyecto (texturas + anims) y en la cuenta (assets API) — el modal no tiene estado duplicado. Ver `SPRITE_TOOL_PLAN.md` para la historia y `docs/ARCHITECTURA.md §5.3`.

---

## Por qué va fluido (arquitectura del reload en vivo)

`notify()` de cualquier mutación → `main.ts` dispara reload con **throttle** (`reloadMs()`: 120 ms normal, 250 ms con mundos >40k sectores; no debounce puro: el pincel muta cada frame y un debounce hambriento nunca dispara) → `EditorViewport.reload()` → `Engine3D.setWorld(project)`:

1. `validateProject` (rechaza datos rotos, conserva el mundo anterior).
2. `WorldMesh.applyHeightsIfOnlyChange`: **vía rápida**. Si solo cambiaron alturas de piso de sectores con slot registrado (mismos ids/orden/vértices-XZ, sin paredes afectadas), parchea los `y` en el `BufferAttribute` mergeado + `computeVertexNormals()` + `needsUpdate` → la GPU recibe un `bufferSubData`. Nada se recrea. (~25 ms por pasada en 32 m; ~0 en 8 m).
3. Si no (topología, Mover, salas, sprites…): `WorldMesh.build` completo — `clear` reutilizando renderer y texturas.

Costes por reload a 32 m: clonar 23 ms · validar 20 ms · índice BVH 48 ms · geometría 25 ms (vía rápida).

**Camino caro (cambia el bloque `render` o llegan texturas nuevas):** recrea el motor entero (`new Engine3D`). Dos reglas que no se pueden saltar:

- La decisión barato/caro usa `renderSignature()` + `worldTextureSignature()` (`viewport/renderSignature.ts`): firmas **estables** (claves ordenadas en profundidad). Un `JSON.stringify` a pelo era sensible al orden y Postgres (JSONB) devuelve las claves ordenadas por longitud+alfabeto → los mismos valores parecían un cambio y cada carga desde la API recreaba el motor.
- El motor viejo se **libera ANTES** de crear el nuevo (`dispose()` → `createEngine()` → `load()`). `canvas.getContext()` devuelve el MISMO contexto: dos `WebGLRenderer` vivos sobre el mismo canvas corrompen el estado GL y el frame lanza; como `tm.update()`/`overlay.draw()` van al final del frame (tras `render()`), el fallo deja **todas las herramientas muertas**. Si el nuevo motor no carga, se avisa (`viewport.onError` → toast) y el viewport queda sin motor (el bucle lo tolera).

**Limitaciones conocidas:**
- El `ceilH` fijo de 50 m genera el "techo" gris sobre cada terreno (propuesta de fix: campo `noCeil` — idea 5, pendiente).
- El pincel emite un `setFloorHeight` (notify) por celda tocada; el throttle lo amortigua — batching por frame pendiente si llegara a molestar.
- Undo no captura todavía los trazos de pincel como una sola acción.

## Cuenta — sesión backend (C5a)

Botón de cuenta (de **texto**, extremo derecho del toolbar, junto a Playtest): con sesión es **«Cerrar sesión»** en rojo (`btn--danger`, tooltip con el login) y un clic **cierra sesión y lleva a la vista `#/login`**; sin sesión es **«Iniciar sesión»** y navega a la vista `#/login` (**Iniciar sesión / Registrarse**, split-screen: panel de marca + formulario; el editor queda montado detrás). La vista lleva iconos lucide en los inputs, **toggle de visibilidad de contraseña** (ojo) y **estado de carga** (spinner en el botón al enviar).

- Consume el backend real: `POST /auth/register` y `/auth/login` (proxy `/api`+`/auth` de Vite → `127.0.0.1:3000`, same-origin).
- La sesión (user + tokens) vive en una **cookie** (`raycast_session`, 7 días) — no localStorage; el contrato `{success,data,error}` lo valida `api.ts` y los errores se muestran con `message` amigable.
- **C5b+C5c (realizado):** con sesión el proyecto se guarda en la nube — Guardar (Ctrl+S) hace `PATCH /api/projects/:id` con `{nombre, data}` (reemplaza el árbol v3 completo; `data.meta.name` sincronizado con `nombre` de la DB), y si la cuenta está vacía se crea uno (`POST`). **C5c: la sesión es obligatoria** — sin sesión, Guardar/Exportar/Importar/sprites/audio muestran toast y navegan a la vista `#/login` (`requireSession`); ya no hay guardado local (localStorage eliminado). Los assets (frames, audio) suben a la API (`POST /api/assets`) y el documento guarda su URL servida (`/api/assets/<id>/file`, pública). 401 → sesión expirada (logout + toast).
- **C5d (realizado):** al abrir, el Studio pide el **documento de partida a la API** (`loadStartProject`): con sesión abre el último proyecto de la cuenta o crea el primero desde su plantilla (`tpl-studio`); **sin sesión no hay nada cargado** — el editor arranca con un documento vacío (solo grid y ejes) y sin peticiones, ni siquiera hace falta el backend. Si con sesión el backend falla (o la sesión caducó), **el editor abre igual vacío con un toast de aviso** — nunca se queda la pantalla en blanco. Al iniciar sesión, la nube toma el relevo: carga el último proyecto, sube lo que hayas dibujado en vacío o, si sigue vacío, crea el primer proyecto desde tu plantilla.
- **Mis proyectos (C5e, realizado):** botón en la toolbar (`folder-open`) o `Ctrl+Shift+O` abre el **selector de proyectos** del usuario con sesión: lista con **nombre + fecha de edición** (`updatedAt`), acciones por fila **Abrir** (carga el árbol v3 completo del proyecto elegido) y **Borrar** (con **diálogo de confirmación**; al borrar la lista se refresca) + botón **Nuevo proyecto** (crea desde la plantilla personal y lo abre). Sin sesión el selector no aparece: `requireSession('ver tus proyectos')` pide iniciar sesión (toast + vista `#/login`). Detalle: si el documento actual tiene **cambios sin guardar**, abrir otro pide confirmación antes de descartarlos (`dirty` flag en `main.ts`). Lógica de datos en `studio/src/io/MyProjects.ts` (testeable, sin DOM), UI en `studio/src/ui/ProjectPicker.ts` + `ConfirmDialog.ts`, `openProject(id)` reutilizado por el arranque (`initCloudProject`) y por el selector.
- **Fix 2026-09-17 (detectado en la validación) — «al iniciar sesión dejan de funcionar todas las herramientas»:** tres bugs encadenados del flujo de carga. (a) Arrancar sin sesión daba `render: {}` (`fromProjectJson` pisaba el default del `EditorState` con un objeto vacío) → el motor inicial usaba los defaults del `Renderer3D` (fov 75 / far 200) y la primera carga desde la nube **siempre** entraba en el camino caro. (b) Ese camino creaba el `Engine3D` nuevo con el viejo aún vivo (dos `WebGLRenderer` sobre el mismo canvas) → frame roto y, con él, las herramientas. (c) `applyDoc` usaba `Object.assign(doc, state)`, que copiaba también `handlers` y dejaba el documento **sordo** (ni flag de cambios ni reload en vivo). Arreglos: `EditorState.applyFrom()` (copia solo datos), `renderSignature()` (firma estable del render), `Serializer` respeta el default sin `render`, y `EditorViewport.reload` libera el motor viejo antes de crear el nuevo (con `onError` → toast si falla). Tests: `studio/tests/render-signature.test.ts` + `viewport-reload.test.ts` + los nuevos casos de `serializer.test.ts`.


## Dónde está cada cosa

| Pieza | Archivo |
|---|---|
| Lógica pura de herramientas (crear, mover, cerrar sala, terrenos, pincel, adyacencia) | `studio/src/tools/tools.ts` |
| Máquina de estados de la herramienta activa (clics, arrastre, pincel por frame, popover) | `studio/src/tools/ToolManager.ts` |
| Picking geométrico (proyecciones, puntos-en-polígono, clamps) | `studio/src/tools/picking.ts` |
| Datos del documento y mutaciones + `notify()` | `studio/src/editor/EditorState.ts` |
| Picking con cámara + bucle de render + reload | `studio/src/viewport/EditorViewport.ts` |
| Gizmos del editor (puntos, líneas, selección) | `studio/src/viewport/Overlay2D.ts` |
| Cielo clásico (telón) y realista (día/noche): sun/moon/niebla | `engine/core/sky.js`, `engine/three/SkySystem.js`, `engine/core/daylight.js`, `engine/three/SunSystem.js` |
| Toolbar/atajos 1–7 + teclas 8 (Cielo) y 9 (Audio) + throttle de reload | `studio/src/main.ts` |
| Cliente API + sesión (C5a): `apiFetch`, `apiLogin`/`apiRegister`, tokens; modal Cuenta | `studio/src/io/api.ts`, `studio/src/io/session.ts`, `studio/src/ui/AuthModal.ts` |
| Guardar/cargar en la nube (C5b): CRUD proyectos, PATCH data completo, manejo 401 | `studio/src/io/CloudProject.ts`, `main.ts` (saveCurrent/initCloudProject) |
| Documento de partida (C5d): plantilla de la API con sesión, editor vacío sin sesión, aviso si el backend falla con sesión | `studio/src/io/StartProject.ts`, `main.ts` (arranque, initCloudProject) |
| Selector Mis proyectos (C5e): lista/abrir/borrar por API, confirmación de borrado y de cambios sin guardar, `openProject(id)` | `studio/src/io/MyProjects.ts`, `studio/src/ui/ProjectPicker.ts`, `studio/src/ui/ConfirmDialog.ts`, `main.ts` (openProject/initCloudProject) |
| Autoría de la plantilla (C5d): `npx vite-node scripts/export-template.ts` → `server/db/seeds/tpl-studio.json`; seed con `npm run seed:templates` | `studio/scripts/export-template.ts`, `server/src/scripts/seed-templates.ts` |
| Assets por API (C5c): sprites/audio → `POST /api/assets`, listar por `?tipo`, URL servida `/api/assets/<id>/file`; sin localStorage | `studio/src/io/assetApi.ts`, `studio/src/io/api.ts` (apiUploadAsset/apiListAssets) |
| Audio popover: puente API (C5c): `AudioAssetBridge` (requireSession/upload/listUrls) | `studio/src/tools/ToolManager.ts`, `main.ts` (inyecta bridge) |
| Motor de audio (Web Audio: buses, espacial, ducking, loops) | `engine/core/audio.js`, `engine/core/music.js` |
| Motor: alturas por vértice, BVH, mallas, slots y vía rápida | `engine/core/sector.js`, `engine/three/WorldMesh.js`, `engine/Engine3D.js` |
