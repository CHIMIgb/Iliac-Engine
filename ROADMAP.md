# ROADMAP — Motor de Juego + Editor de Niveles

> Motor 3D interno y editor de niveles ligero para desarrollar nuestro propio juego RPG retro-3D.
> Plan maestro del proyecto.

---

## 1. Visión

Construir un **motor de videojuegos 3D** (estilo Wolfenstein 3D → Doom → Daggerfall) y un **editor de niveles ligero** dedicados exclusivamente a desarrollar nuestro propio juego. El motor proporciona el renderizado 3D (Three.js/WebGL), la física cinemática de sectores poligonales, el audio espacial y la gestión de entidades. La **lógica del juego** — combate, inventario, narrativa, IA, misiones, diálogos — se programa **directamente en TypeScript**, consumiendo la API del motor.

El proyecto tiene **dos capas**:

- **Motor del juego** (`engine/`) — JS vanilla puro, aislado. Lee `project.json` y ejecuta el mundo: render 3D, física, audio, sprites, sistema de entidades.
- **Editor de niveles** (`studio/`) — TypeScript + Vite. Herramienta para crear mundos: pintar sectores, ajustar alturas, colocar entidades, gestionar assets. Escribe `project.json`.

**Principio rector:** un juego creado = un `project.json` + `assets/`. El editor escribe datos; el motor lee datos. La lógica del juego se implementa en TypeScript consumiendo la API pública del motor, no con visual scripting.

---

## 2. Decisiones y justificación técnica

| Decisión | Justificación |
|---|---|
| **Web, no escritorio** | WebGL da GPU desde el navegador. Si algún día se quiere desktop, Electron/Tauri envuelve el mismo TypeScript sin reescribir nada. |
| **Motor 3D (Three.js)** | Render en perspectiva real con verticalidad (pisos/techos con altura, rampas, portales). El `project.json` define `renderMode: '3d'` fijo. |
| **TypeScript + Vite + Vitest** | Tipado para el modelo de datos, build modular, dev-server `npm run dev` y tests integrados. |
| **Three.js para 3D** | Reutilizar librería madura. El trabajo propio es el *sector system* (verticalidad) encima del pipeline gráfico. |
| **Formato de datos propio, único** | Desacopla editor ↔ motor. El editor escribe JSON; el motor lee el mismo JSON. Schema versionado. |
| **Física cinemática ligera** | Mover-y-colisionar contra sectores + gravedad, escaleras, elevadores y triggers. Un Rigidbody completo es sobredimensionado para este género. |
| **Lógica del juego en TypeScript** | La IA, combate, inventario, misiones, diálogos y narrativa se programan en TS consumiendo la API del motor. Código directo > visual scripting para un equipo pequeño con capacidad de programar. |
| **Sistemas RPG inspirados en Daggerfall Unity** | Referencia de arquitectura para combate, quests, diálogos, facciones, clases. Blueprint de diseño, no código copiable. |
| **Fidelidad de época** | Tipografías DOS/rpg 90s y pantallas de carga definen la identidad visual retro. |
| **Compilación estática local** | Los juegos se compilan localmente a HTML autónomo o se ejecutan directamente desde el dev-server. Sin backend, sin base de datos de usuarios, sin galería cloud. |

---

## 3. Análisis de los componentes del motor

| Componente | ¿Se crea? | Forma concreta | Justificación |
|---|---|---|---|
| **Sistema de renderizado** | ✅ Sí | Motor **3D** (Three.js/WebGL) con cámara perspectiva (juego) y ortográfica (editor top-down). | Three.js evita reinventar WebGL; sector system con verticalidad propio. |
| **Motor de físicas** | ✅ Sí (ligero) | Física cinemática: mover-y-colisionar contra sectores, gravedad, escaleras, elevadores, triggers. | Cubre el 100% de mecánicas del género sin Rigidbody completo. |
| **Gestor de audio** | ✅ Sí | Web Audio API: PannerNode para sonido espacial 3D, música en loop, SFX one-shot. | Necesario en cualquier RPG. |
| **Sistema de scripting** | ✅ Como código | **TypeScript** consumiendo la API del motor. La lógica del juego se escribe directamente en TS. | Más rápido de iterar, depurar y mantener que visual scripting para un equipo que programa. |
| **Gestión de escenas / niveles** | ✅ (visión futura) | Múltiples escenas/niveles (`scenes[]` en `project.json`), transiciones entre ellas. | Multi-escena es mínimo de motor RPG completo. |
| **Sistema de cámaras** | ✅ (visión futura) | Cámara gestionable: primera persona, cinemática, vista cenital. | Mínimo para cutscenes y alternancia de vistas. |

---

## 4. Arquitectura general

```
┌─────────────── EDITOR (TypeScript + Vite) ────────────────┐
│  Level Editor · 3D Viewport · Asset Manager · Entity Builder │
│  Sprite Pipeline · Design System                            │
└────────────────────────┬──────────────────────────────────┘
                         │  escribe DATOS (project.json + assets/)
┌────────────────────────▼──────────────────────────────────┐
│  MOTOR DEL JUEGO (JS vanilla puro, aislado)                │
│  Lee project.json: render 3D · física · audio · entidades  │
│  sin TypeScript, sin build, sin framework                   │
└────────────────────────┬──────────────────────────────────┘
                         │  lee el mismo project.json
              DEMO / JUEGO (consumidor)
```

**Principio rector:** nada duplicado entre capas. El editor escribe datos; el motor los lee. La lógica del juego se programa en TS consumiendo la API del motor (fuera de estas dos capas, como un módulo del juego).

---

## 5. Modelo de datos (`project.json`)

```jsonc
{
  "meta":       { "name", "schemaVersion", "renderMode": "3d", "author" },
  "camera":     { "posX", "posY", "posZ", "yaw", "pitch" },
  "world": {
    "vertices": [ { "id", "x", "y" } ],
    "sectors":  [ { "id", "vertexIds": [...], "floorH", "ceilH",
                     "floorSlope"?: { "axis": "x"|"y", "angle" },
                     "ceilSlope"?:  { "axis", "angle" },
                     "floorTex"?, "ceilTex"?, "wallTex"? } ],
    "walls":    [ { "id", "a", "b", "sectorFront", "sectorBack"?, "tex"?, "portal"? } ],
    "ramps":    [ { "id", "type": "slope"|"stairs", "direction": { "x", "y" },
                     "rise", "run", "tex"? } ],
    "sprites":  [ { "id", "tex", "pos": { "x", "y", "z" }, "scale", "billboard"? } ],
    "textures": { "id": "ruta_o_color" }
  },
  "entities":   [ { "id", "type", "sprite", "pos": {x,y,z}, "stats": {} } ],
  "audio":      [ { "id", "src", "bus"?: "music"|"sfx"|"ambience"|"voice", "loop"?, "volume"?,
                    "spatial"?: { x?, y?, z?, follow?, refDistance?, maxDistance?, rolloff? },
                    "variations"?: ["ruta"], "layers"?: ["ruta-stem"] } ],
  "music":      { "id", "intensity"?: 0|1|2, "bpm"? },
  "items":      [ { "id", "name", "type", "effects", "price", "icon", "stackable" } ],
  "spells":     [ { "id", "name", "school", "manaCost", "effects", "fx" } ],
  "npc":        [ { "id", "sprite", "dialogueId", "faction", "shopId" } ],
  "dialogue":   [ { "id", "nodes": [ { "text", "options", "conditions", "actions" } ] } ],
  "quests":     [ { "id", "title", "stages": [ { "step", "condition", "action" } ], "rewards" } ],
  "economy":    [ { "id", "currency", "shops": [ { "items", "prices", "restock" } ] } ],
  "progression":[ { "id", "class", "attributes", "skills", "xpCurve", "perLevel" } ],
  "localization": { "es": { ... }, "en": { ... } }
}
```

**Regla:** schema versionado + validadores. El `project.json` v3 (sectores poligonales, alturas, portales) es el contrato de datos entre el editor y el motor.

### Schema v3 (actual)

El esquema usa un modelo de **sectores poligonales 2D extruidos en 3D**:

**El set como hora del día:** SKY00–SKY30 cubre el ciclo (el motor carga el cielo nuevo antes de retirar el viejo: cambiar de set no parpadea). La subherramienta de auto-avance con slider se retiró por decisión del usuario: el selector es un solo `<select>`.
- **Sectores** → polígonos convexos (o cóncavos con ear-clipping) con `floorH`/`ceilH` independientes, opcionalmente con `floorSlope`/`ceilSlope` para superficies inclinadas.
- **Paredes** → segmentos entre dos vértices. Cada pared pertenece a un `sectorFront` y opcionalmente un `sectorBack` (portal = pared transitable).
- **Rampas** → superficies inclinadas (`slope`) o escaleras de peldaños (`stairs`) posicionadas dentro de sectores.
- **Sprites** → entidades 2D billboard posicionadas en coordenadas 3D (`x`, `y`, `z`).
- **Textures** → mapa de id a ruta de imagen o color sólido.
- **Audio** (F4.5) → `audio[]` define las voces (buses `music|sfx|ambience|voice`, loops, espacial 3D con `follow` de sprite, `variations` de SFX y `layers` de stems); `music` elige la pista activa e intensidad 0–2. El motor las expone en `engine.audio`/`engine.music` (Web Audio API: buses en dB, limiter, pool de one-shots, ducking).

Migración automatizada de versiones anteriores: un migrador Zod convierte v1/v2 a v3 al cargar.

---

## 6. Catálogo de herramientas (Editor)

El editor contiene únicamente las herramientas necesarias para crear el mundo del juego. Los sistemas RPG (combate, inventario, misiones, diálogos, magia) se programan directamente en TypeScript.

| # | Herramienta | Estado | Descripción |
|---|---|---|---|
| 6.1 | **Level Editor** (mapa + sectores + verticalidad Z + rampas) | ✅ F3 | Pintar sectores, ajustar piso/techo, portales, colocar entidades |
| 6.2 | **3D Viewport / Playtest** | ✅ F2 | Vista de juego en vivo + cámara orbit para editar |
| 6.3 | **Asset Manager** local (texturas, sprites, audio) | 🆕 | Biblioteca central: importar, organizar, previsualizar assets |
| 6.4 | **Entity Builder** básico (posicionar NPCs) | 🆕 | Elegir sprite + **animación (frames de 6.5)** → tipo → stats básicos → posición en el mapa |
| 6.5 | **Sprite Pipeline** simplificado (Slicer + Animator) | 🆕 | Cortar hojas de sprites en frames, definir animaciones (idle/walk/attack/death) **y asignarlas a entidades vía Entity Builder (6.4)** |
| 6.6 | **Design System** / Componentes UI reutilizables | ✅ F0.7 | Paleta, tipografía, espaciado, componentes |
| 6.6b | **Cielo — dos estilos en el popover** (Clásico | Realista) | ✅ F4.7 | Tecla 8: pestaña «Clásico» = telón Daggerfall (lo de siempre); «Realista» = cielo 3D con hora 0–24, sol/luna visibles, estrellas, aurora boreal en el polo norte (**con color elegible**), avance automático opcional, sombras e inclinación solar |
| 6.7 | **Dungeon Browser** (mazmorras pre-hechas) | 🆕 | Bloque 16×16 recurrible, retícula estilo Daggerfall, preview 2D, insertar al proyecto |
| 6.8 | **Audio Tool** — MVP ambiente (tecla 9) | ✅ F4.6.a | Popover de bucles `bus:'ambience'` (lista desde `assets/audio/` vía middleware + botón «Cargar sonidos» que sube del explorador, volumen, preview, quitar); arrancan en bucle al entrar al playtest y callan al salir. Música/NPC/Acciones: modelo de datos vivo, editor pendiente · **C5c (2026-09-17):** la lista/subida de audios pasan a la API de assets (`GET /api/assets?tipo=audio` y `POST /api/assets`, sesión obligatoria; el middleware de Vite queda solo como servido estático) |
| 6.9 | **Puertas y Ventanas** (manual y automática) | 🆕 | Colocar puertas/ventanas a mano (clic en una pared) o generarlas automáticamente en huecos del mapa; animación de giro/deslizamiento y condiciones (llave, trigger, blueprint) |
| 6.10 | **Building Browser** (edificios pre-hechos) | 🆕 | Plantas listas de casas, granjas, edificios, castillos, torres… insertables al proyecto y editables (estilo 6.7 Dungeon Browser) |
| 6.11 | **Generador de Paisaje aleatorio** | 🆕 | Terreno procedural desde el editor: semilla controlable, amplitud, biomas y regeneración (no solo el paisaje determinista de `sample-project.ts`) |
| 6.12 | **Poblamiento por Entorno** | 🆕 | Generación automática de enemigos/población según bioma (bosque, pantano, mazmorra) con densidades configurables |
| 6.13 | **Editor de Escenas** | 🆕 F9 | Crear varias escenas (mundos/niveles) en el editor y conectarlas: puertas de escena, transiciones y viaje entre ellas |
| 6.14 | **Panel Debug / Performance** | 🆕 | Overlay de FPS, memoria, VRAM, CPU en tiempo real + consola de errores del juego durante el playtest |

### 6.1 Level Editor — Primer Hito (✅ implementado)
- **Objetivo:** editar el mundo: sectores poligonales con altura de piso/techo, rampas, portales, zonas de trigger y colocación de entidades.
- **Flujo:**
  1. Vista 2D top-down (pintar sectores con cámara ortográfica).
  2. Panel de materiales (Asset Manager) → pintar suelo/paredes.
  3. Seleccionar sector → sliders de elevación piso/techo.
  4. Colocar entidades desde el Entity Builder (drag & drop al viewport).
  5. Zonas de trigger → enlazar a código TS o comportamiento predefinido.
  6. Playtest con F5 (runtime con el proyecto en memoria).

### 6.2 3D Viewport / Playtest (✅ implementado)
- **Objetivo:** vista de juego en vivo dentro del editor + vista orbit para editar.
- **Flujo:** F5 → runtime con el proyecto en memoria → WASD + ratón → F6 vuelve al editor.

### 6.3 Asset Manager — 🆕
- **Objetivo:** biblioteca local de assets (texturas 64×64, sprites, audio). Importar, organizar, previsualizar, optimizar.
- **Flujo:** importar → organizar → id autogenerado → disponible en dropdowns de todos los editores.

### 6.4 Entity Builder — 🆕 (simplificado)
- **Objetivo:** colocar entidades (NPCs, enemigos, props) en el mapa con stats básicos.
- **Flujo:** elegir sprite → tipo (enemy/npc/prop) → stats básicos (hp/damage/speed) → posición → guardar en `entities[]`.

### 6.5 Sprite Pipeline — 🆕 (simplificado)
- **Objetivo:** cortar hojas de sprites en frames y definir animaciones (idle/walk/attack/death).
- **Flujo:** PNG → detectar grilla → recortar → nombrar animación → fps/loop → exportar frames + JSON.

### 6.6 Design System — ✅ (ya implementado)
- **Objetivo:** paleta de colores (tokens CSS), tipografía, espaciado, componentes UI reutilizables.

### 6.7 Dungeon Browser — 🆕 (mazmorras pre-hechas)
- **Objetivo:** mazmorras curadas listas para insertar al proyecto y seguir editando.
- **Autoría:** bloques 16×16 (celda base) con pasajes centrados de 4 u; retícula normalizada con rotación 0/90/180/270 (estilo bloques Daggerfall, UESP).
- **Ensamblaje:** `assemble()` rota bloques, fusiona sus mundos y sella con pared sólida las bocas sin vecino con pasaje recíproco.
- **UI:** botón en la barra (Mazmorras) → modal con listado + preview 2D → "Añadir al proyecto" (fusión vía API pública del EditorState, offset libre a la derecha del mundo).
- **Estado:** Fase A (bloques, definiciones, ensamblador + tests) y Fase B (modal, preview 2D, integración barra) ✅ realizadas.

---

## 7. Flujo de trabajo del juego

```
1. Editor: abrir Level Editor → pintar sectores con alturas y portales
2. Asset Manager: importar texturas y sprites
3. Entity Builder: colocar NPCs y enemigos con stats básicos
4. Playtest (F5): caminar por el mundo, verificar verticalidad y colisión
5. Programar lógica en TypeScript:
   - Combate, inventario, magia → módulos TS que consumen la API del motor
   - IA de enemigos → FSM/behavior trees en TS
   - Diálogos y misiones → árboles de datos en project.json + lógica TS
6. Compilar → HTML autónomo jugable (o ejecutar desde dev-server)
```

---

## 8. Fases de implementación (referencia histórica)

> Las fases originales se conservan como referencia. El esquema actual de fases está en §14–§15.

Ver §15 para la ruta crítica actual.

---

## 9. Estructura de directorios objetivo

```
motor-raycast/
├── engine/                     ← MOTOR DEL JUEGO · JS vanilla puro, aislado
│   ├── core/                   → math.js · player.js · physics.js · collision.js
│   │                            → sector.js · stairs.js · blueprint-runtime.js
│   │                            → audio.js · music.js (F4.5)
│   ├── three/                  → Renderer3D.js · WorldMesh.js · SectorGeometry.js
│   │                            → SpriteSystem.js · textures.js · StairsMesh.js
│   ├── Engine3D.js             → orquestador: carga, loop, API pública
│   └── index.js                → API pública del motor (ESModules)
├── contract/                   ← CONTRATO `project.json` (schema v3) · fuente única
│   ├── project-schema.js       → validador (migrado desde engine/core/validate.js)
│   └── project-schema.d.ts     → tipos TS para Studio/Backend (puro, sin lógica)
├── studio/                     ← EDITOR · TypeScript + Vite
│   ├── src/
│   │   ├── main.ts · style.css
│   │   ├── ui/                 → Design System (botones, inputs, tabs, etc.)
│   │   ├── level-editor/       → Level Editor (vista 2D + canvas)
│   │   ├── blueprints/         → Blueprint Editor (LiteGraph.js) ← temporal, será reemplazado por código TS
│   │   ├── asset-manager/      → Asset Manager local
│   │   └── layout/             → AppLayout, Toolbar, StatusBar
│   ├── tests/                  → Vitest (front)
│   ├── vite.config.ts · tsconfig.json · index.html
├── test/                       ← Tests del motor (JS vanilla)
│   └── engine/                 → physics, collision, engine3d, blueprints, etc.
├── assets/                     ← Assets de prueba (NO versionado)
├── ROADMAP.md
├── AGENTS.md
├── DESIGN.md
└── package.json · opencode.json
```

> **Nota:** `engine/` es lo primero; el editor (`studio/`) se construye encima consumiendo el motor. (La antigua `demo/` se eliminó en 2026-09-16: el consumo de ejemplo vive en el playtest del Studio y en `test/engine/`.)

---

## 10. Principios de calidad

- **Energía por mantenimiento:** una prueba que falla = feature no cerrada.
- **Cero duplicación:** todo vive una vez. El motor no duplica lógica del editor ni viceversa.
- **Reutilizar antes que crear:** Three.js, Vitest, Web Audio API, LiteGraph.js (temporal).
- **Drag & drop como estándar de UX:** assets al viewport, entidades al mapa.
- **Fidelidad retro en cada detalle:** tipografías DOS, pantallas de carga, ruido del píxel.
- **Separación estricta de capas:** motor (JS vanilla) vs editor (TS/Vite). El motor NO importa nada del editor.

---

## 11. Estado del plan

| Fase | Estado |
|---|---|
| F1 Motor de raycast base en **JS vanilla** (de Lode) | ✅ Validada |
| F2 Verticalidad / 3D (sector system) sobre el motor F1 | ✅ Migración completada |
| F2.5 Motor de sectores poligonales: rampas/escaleras + sprites billboard + física | ✅ Validada |
| F2.6 Terreno procedural: Simplex noise + generador de grilla + texturas por pendiente | ✅ Realizada |
| F2.6+ Niebla atmosférica (**Distance Fog** vía `render.fog` en project.json, consumida también por la malla del Studio) | ✅ Realizada |
| F3 Studio MVP: Base + Design System (Vite+TS) | ✅ Validada |
| F3 Studio MVP: **Level Editor Mínimo** (Vite+TS) | ✅ Realizada |
| F4 Studio: **Herramientas de edición 3D** (picking, tools, ToolManager, Overlay2D, viewport interactivo) | ✅ Validada |
| F4+ **Herramienta Mover (tecla 3) + selección múltiple Shift+clic**: traslación rígida de vértice/pared/sector/sprite, drag de grupo y Delete múltiple | ✅ Realizada |
| F4+ **Herramienta Terreno (tecla 7)**: suelo plano de 8–32 m como grilla de celdas de 0,5 m con vértices compartidos (formato `floorH` por vértice del motor); el editor solo marca las 4 esquinas de cada colocación (los interiores existen para el pincel, no se pintan ni capturan); **modo Moldear** esculpe con PINCEL solo la zona bajo el cursor (radio 3 m, decaimiento suave, 2 m/s frame-independent vía `update(dt)`, dirección fija según Elevar/Hundir); Mover traslada la colocación completa como una pieza; altura en vivo en la statusbar; popover con tamaño libre 8–64 m, celda 0,5–2 m, fuerza/radio del pincel ajustables y colocación adyacente (nunca solapa) | ✅ Realizada |
| F4+ **Cielo Daggerfall (tecla 8)**: horizonte lejano `world.sky {set:0–30, frame?:0–31}` — técnica clásica de telón 2D (billboard único FIJO — no cambia al girar el yaw, se retiró el scroll de 32 fotogramas; altura angular natural del fotograma 512×220 sin deformar, z-buffer; sin skybox 3D); DOS subherramientas independientes en el popover: «Horizonte» (carpeta SKY00–SKY30) y «Hora del día» (franja 0–31 dentro del set, cambio de frame sin recargar texturas); `engine/core/sky.js` con `SKY_SETS`, `SKY_FRAMES`, `skyFrameLabel()`; `npm run setup:sky` importa los assets (no versionados); demo con SKY15. **Fix 2026-09-10:** el telón era un plano vertical a D=500 (== far) con borde superior finito → al levantar la cámara se recortaba y dejaba ver la caja oscura del fondo; ahora es un quad anclado a la cámara que cubre siempre todo el viewport (sin z-test, dibujado primero), con Y-shear por UV que clava el horizonte en el borde inferior al mirar arriba y estira el cenit (ClampToEdge) — el horizonte se ve por mucho que se levante la vista | ✅ Realizada |
| F4+ **Pulido de playtest y grid**: al entrar a juego se limpian los gizmos 2D (vértices/sprites) y se ocultan las cajas de entidades (reaparecen al volver a orbit); el botón Playtest alterna icono play↔stop (y título) sincronizado vía `onModeChange` (botón, F5 y Tab); la grilla de referencia sigue a la cámara con snap a la celda de 1 m y mide 2000×2000 m, de modo que su borde físico (±1000 m) queda siempre más allá del `far` (500 m) y parece infinita | ✅ Realizada |
| F4+ **Mapa por defecto 100×100 m (celdas 2 m, 2.500 sectores)**: paisaje determinista en `sample-project.ts` (`landscapeHeight`/`MOUNTAIN`) — **montaña central** cónica de ~50 m con flancos rugosos en (50,50), **río** meandro que cruza de O a E por el sur (~z 18, lecho plano 0,25 m sobre vértices compartidos) y **resto terreno medio irregular** (colinas FBM 0–5 m); sin texturas por defecto: el suelo usa el gris de fallback del motor (0x555555); techo 200 m (`placeTerrainAt` nuevo parámetro `ceil`); `hiddenTerrainVertices` memoizado (corrige el coste O(n)/frame con mapas grandes); throttle de reload 250 ms con >40k sectores; tests en `studio/tests/landscape.test.ts`. (Se probaron 500×500 con biomas, 250×250 y 150×150: grandeza/traba según tamaño; fijado en 100 m, decisión del usuario) | ✅ Realizada |
| F4+ ~~Pantalla (tecla 9)~~ y CRT: retirados por decisión del usuario — el render vuelve a **resolución nativa** a pantalla completa (el buffer interno fijo dejaba el editor en miniatura) | — Retirada |
| F4+ **Entidades apoyadas en el terreno**: `placeSpriteAt`/`placeEntityAt`/`moveSpriteTo` y el drag de la herramienta Mover ya no fijan `pos.z` a 0 ni conservan la altura vieja — re-muestrean el terreno con el helper `floorHeightAtPoint` (`tools.ts`, escanea sectores con `pointInSector` + interpola `floorH` con la fórmula del motor `getFloorHeightAt`, fan-triangulation incluidas pendientes; fuera del mapa → 0). Limitación asumida: esculpir el terreno NO re-apoya las entidades ya colocadas (se re-apoyan al moverlas). Test en `tools.test.ts` | ✅ Realizada |
| F4.5 **Audio Engine** (Web Audio API: buses, SFX espacial, música adaptativa): `engine/core/audio.js` — un `AudioContext` perezoso (creado en `resume()` al primer gesto), mezclador `Master(limiter)←{Music,SFX,Ambience,Voice}` con ganancia en dB (`linearToDb/dbToLinear`), loops **múltiples simultáneos** (música + ambiente + bucles de entidades), SFX one-shot **fuente nueva por disparo** (las `AudioBufferSourceNode` no se rearancan; se cachea el buffer decodificado por `src`) y variación anti-machine-gun (pitch ±6 %, volumen ±20 %, muestras), espacial 3D HRTF `inverse` con `PannerNode` (posición fija o `follow` de sprite, `updateEmitters()` por frame; propiedades numéricas toleradas vía `_setNodeProp` — Chrome expone `refDistance` etc. como doubles, no AudioParams), `ducking` de Music −12 dB (attack 10 ms/release 400 ms) y `setBusVolume(0..1)` en dB; **fail-safe por tres capas**: `_dead` silencia el subsistema con una warning, `Engine3D.update` aísla las llamadas de audio y `EditorViewport._frame` re-programa el rAF siempre (el audio es opcional: jamás congela el editor); `engine/core/music.js` — `AdaptiveMusic` por layering vertical (stems arrancados juntos, la intensidad 0–2 solo mueve ganancias con ramps, nunca se desincroniza) + `secondsPerBeat/timeUntilNextBeat/levelFromIntensity`; schema `audio[]`+`music{}` (validate.js, aditivo); `Engine3D` crea/recrea (`setWorld`), oído en `update()`, cierra en `dispose()`, API `resumeAudio()/stopAudio()`; Studio: `EditorState.audio/music` + Serializer passthrough + mapa por defecto con música 2 stems, viento, río espacial, guardián NPC (sprite con `spatial.follow`) y pasos por distancia en playtest; `npm run setup:audio` sintetiza 12 WAVs retro procedurales (sin copyright, no versionados) con **destino único `assets/audio/`** (la demo los referencia como `../../assets/audio/`; sin `manifest.json` — la lista la sirve el middleware de Vite vía `GET /assets/audio/list`); demo jugable `demo/audio` (1/2/3 intensidad, F/H golpes, V voz con ducking, M mute). **Decisión del usuario 2026-09-12: el mapa por defecto del Studio ya NO precarga audio (`doc.audio = []`, `doc.music = null`); la herramienta de Audio añade sonidos bajo demanda.** Tests: `test/engine/audio.test.js` (12) + `music.test.js` (4) con AudioContext stub inyectable | ✅ Validada |
| F4.6.a **Herramienta de Audio (tecla 9) — MVP ambiente**: popover estilo Cielo (`openAudioPicker`) para escribir bucles `bus:'ambience'` en `doc.audio` (archivo ▾ desde `GET /assets/audio/list` — el middleware de Vite lista la carpeta `assets/audio/` del repo; sin lista (dev server caído) → ruta libre; volumen; Probar con `AudioEngine` efímero 3 s; ×); **botón «+ Cargar sonidos»**: `<input type="file" multiple>` abre el explorador de archivos y sube cada audio al dev server (`POST /assets/audio/upload`, JSON base64) que lo escribe en `assets/audio/` (el navegador no puede escribir disco; el middleware hace de puente) → refresca la lista y repinta; acepta wav/mp3/mp4/ogg/oga/flac/m4a/aac/webm, máx 50 MB, nombre saneado y base64 validado en `studio/src/io/assetServer.ts` (lógica pura testeada); setters `addAudioDef/updateAudioDef/removeAudioDef/setMusic` en `EditorState` (ids `audio_<n>` únicos, invariante `music.id`); ciclo playtest: `resumeAudio()` al entrar → los `loop:true` suenan en bucle, `stopAudio()` (`halt()`) al salir → silencio, y `resume()` re-crea las fuentes; Música/NPC/Acciones quedan **documentados como pendientes** (pestaña nota + TOOLS.md §9: el modelo de datos y el motor ya los consumen, falta el editor). Tests: `studio/tests/audio-tool.test.ts` (seters/round-trip) + `studio/tests/asset-server.test.ts` (saneado/límite/traversal) + halt/resume en `test/engine/audio.test.js` | ✅ Validada · **C5c (2026-09-17):** el listado y la subida de audios pasan a la API de assets (`GET /api/assets?tipo=audio`, `POST /api/assets`, sesión obligatoria); el middleware de Vite queda como servido estático de `assets/` (proyectos antiguos). |
| **DATABASE.md** — Esquema Prisma/PostgreSQL + plan de fases del backend (A1–C5g) | ✅ Completado |
| F4.7 **Ciclo día/noche e iluminación dinámica — cielo realista**: `world.sky.style:'realista' {hour, dayLengthSec?, shadows?, sunTilt?, sunIntensity?, moonIntensity?, stars?, aurora?, auroraIntensity?, auroraColor?}` (aditivo; sin style = clásico intacto). **`engine/core/daylight.js`** (puro, sin Three): `sunDirection/moonDirection` (anti-solar), `sunElevation`, `paletteFor` (curvas sol/ambiente/niebla; **`night` con curva en S de 16° de crepúsculo** → aurora/luna/estrellas aparecen gradualmente), `advanceHour` (día solar en segundos), `hourLabel`; **`engine/three/SunSystem.js`**: shader atmosférico oficial `three/addons/objects/Sky.js` (Rayleigh → atardeceres), discos de sol/luna (sprites opacos con alphaTest, `depthTest:false` + `renderOrder` negativo → pintados detrás del mundo, nada se cuela en interiores), estrellas (Points que se encienden de noche por tamaño, toggle `stars`), **aurora boreal** (domo interior BackSide con `ShaderMaterial` GLSL procedural — ray-march de ruido triangular 5 octavas, adaptación del Shadertoy «Auroras» de nimitz; **blending aditivo** + `depthTest:true` → translúcida y oculta tras los muros, visible por ventanas; máscara polar -Z = polo norte; toggle `aurora` + intensidad `auroraIntensity` 0.1–3 + color `auroraColor` `'#rrggbb'` mezclado 65 % vía uniform `uColor`; la máscara de horizonte baja hasta ver la cortina de canto cerca del suelo; **luz propia**: `DirectionalLight` sin sombras del color `auroraColor` (intensidad `night×aurora×auroraIntensity×0.3`, anclada a la cámara en la bóveda lejana 500 u → sin punto de origen visible), **dos DirectionalLight**: sol con `shadowMap` PCF 2048 (caja ortográfica 60 m siguiendo al jugador) + luna nocturna sin sombras (`moonIntensity`, anti-solar), y `HemisphereLight`; **`Engine3D._setupSun()`** (firma con `sunSignature`, enclava/desenclava `renderer.setDefaultLights`), avance del reloj en `update()` (solo playtest), interior automático por `ceilTex !== 'sky'` (interiores atenúan el sol ×0.25 — Daggerfall-style); ajustes en caliente por `setWorld` (sunIntensity/moonIntensity/stars/aurora/auroraIntensity/auroraColor se aplican en `_applyPalette` sin reconstruir); **brújula HUD en el motor** (`engine/three/CompassOverlay.js` + `Engine3D.setCompass(on)`: cinta de rumbo horizontal DOM/CSS con marcador central, se desliza con `headingDeg(yaw)` — rumbo 0° = norte = polo de la aurora; el Studio la enciende al entrar en playtest y la demo la usa); `Renderer3D` activa sombras dinámicas y tiñe la niebla con `paletteFor().fogColor`; `WorldMesh`/`StairsMesh` con `castShadow/receiveShadow` (2 líneas aditivas en código validado, declarado en el plan). **Studio**: popover Cielo (tecla 8) con pestañas «Clásico» (comportamiento histórico exacto) / «Realista» (slider hora 0–24 + etiqueta HH:MM, avance 0/10′/20′/60′, checkbox sombras, inclinación 0–90°, **intensidad del sol ×0.1–3, luz de luna 0–100%, checkbox estrellas, checkbox aurora boreal, intensidad aurora ×0.1–3, color aurora (picker nativo + hex)**; escritura por `doc.setSky` con `type:EditableSky` ampliado; `Serializer` ya viajaba `sky` — se tipa `ProjectJson.world.sky`). Demo: import map con `three/addons/` + `engine.setCompass(true)` (brújula del motor en la esquina inferior derecha; el norte del mundo -Z coincide con el polo de la aurora). Tests: `test/engine/daylight.test.js` (6) + 19 en `validate.test.js` (contrato por estilo, retrocompatibilidad, campos cruzados, **ajustes F4.7 válidos/fuera de rango/clásico, `auroraColor` hex**) + `compass.test.js` (4: rotación de la brújula por rumbo) + `studio/tests/sky-style.test.ts` (4: escritura, sin set/frame en realista, round-trip Serializer, clásico sin style). Pendiente (anotado): luces de punto/fog por interior, fases lunares, nubes | ✅ Realizada |
| 🚀 **HITO: DEMO FUNCIONAL** — **plan maestro `MVP_PLAN.md` (T1–T4, camino crítico; reorientado a demo técnica el 2026-12-15)**: **entorno vivo** — terreno con montañas, agua animada, vegetación procedural instanciada, ruinas, ciclo día/noche, niebla y audio ambiente; recorrido libre en playtest. **Combate/IA/enemigos aplazados a post-demo** (v1 del plan en git, commit `f10d684`) | ⏳ En curso — **T1 Agua ✅ realizada** (plano translúcido + vadeo + popover; T2–T4 pendientes) |
| ~~**Evolución UI del Studio — Tweakpane**~~ | ✖ **Cancelada (2026-12-14, decisión del usuario): todo vanilla, sin Tweakpane.** Absorbida por el **rediseño UI/UX completo del Studio** ("Calm Dark" estilo Linear/Raycast) — plan maestro en `planes-realizados/UI_REDESIGN_PLAN.md` (F1 tokens → F6 pulido, sin tocar lógica ni backend) |
| 🎨 ~~**Rediseño UI/UX completo del Studio**~~ — `planes-realizados/UI_REDESIGN_PLAN.md` (F1 Tokens → F2 Shell → F3 Componentes → F4 Modales → F5 Sprite Tool → F6 Pulido) | ✅ **COMPLETADA (F1–F6, 2026-12-14)** — escalera de superficies "Calm Dark", hairline, motion, toasts con icono, modales animados, popovers con skin unificado, auditoría AA; **el usuario validó el resultado siguiendo usándolo** (ajustes posteriores de login sobre el mismo sistema). Plan movido a `planes-realizados/` |
| F5 Asset Pipeline (Asset Manager, Sprite Pipeline) | ⏳ Pendiente (Fase A del Sprite Tool ✅: slicer Auto + Manual — Sprite Tool modal con Paso 1 Cargar y Paso 2 Cortar; Auto = detectSprites con sliders minPixels/gapTolerance + trim, Manual = gridSlice cols×rows/spacing/trailingEmpty con celda derivada; preview numerado en vivo, recorte no destructivo a frames en memoria `textureKeyFor(assetId,i)`, thumbs; **Fase B ✅: animador Paso 3** — plantilla idle/walk/attack/death, drag & drop de frames, quitar/añadir frames por anim con menú de thumbs numerados, preview ▶/⏸ fps/loop/step, nueva anim, **espejo de animaciones** (`${name}_mirror`, frames volteados `_mirror` vía `buildMirroredAnim` — animar/atacar a la izquierda), `buildSpriteAnims` validado con `validateProject` real (acepta `frameKeys`), guardado real (POST `/assets/sprites/upload` por frame → `doc.setWorldTextures` + `setSpriteAnims`; **C5c 2026-09-17: la subida pasó a la API `POST /api/assets`, sesión obligatoria, URL servida `/api/assets/<id>/file`**) y puente "Asignar a sprite del mundo ▾"→`sprite.anim`; motor extendido en 6b: `SpriteSystem` animado (`SpriteAnimator.update(dt)`), `Engine3D` orquesta, `validate.js` valida spriteAnims (≥2 frames existentes, fps>0, loop bool); **Fase C ✅: biblioteca de PNGs sueltos** — keys `frameKeyFromFile(assetId, nombre)` + URLs `spritePath(key)` (frames.ts), `buildSpriteAnims(…, frameKeys?)`, botón "Añadir frames desde archivo…" (lucide `image-plus`), lista `looseFrames` que sobrevive al re-corte, `allFrames()` unifica hoja+sueltos en menú/grilla/preview/guardado, los espejados pasan a sueltos, y **4ª tab "Sprites"** como biblioteca visual (thumbs + click → añadir a la anim activa); sincronizado con la Fase B porque 7e (PNG sueltos) se adelantó a C2. **AssetManager/slicer viejos del plan nunca se crearon → limpieza no aplica**; cifras 17 suites/**210 tests** Studio + 187 motor; **queda Fase D (decidida 2026-09-15): la tab "Sprites" se sustituye por "Biblioteca"** — vista de sprites/animaciones ya guardadas en el proyecto (thumbs reales) + acciones *reasignar* anim a otro sprite y *cargar al animador* (reconstruye frames desde las texturas → Paso 3); **Fase D en curso: D1 (snapshot del proyecto ✅ validado), D2 (tab Biblioteca ✅ validado), D3 (cards con thumbs + mock de sprites ✅ validado), D4 (botón «Asignar a sprite…» en cada card ✅ validado 2026-09-15 — reutiliza el puente `onAssignSprite` y la misma fuente de datos del `spriteSelect`; mock ampliado a 3 sprites del mundo animados para reasignar sin backend; suite 213 verdes); **D5 ✅ implementado 2026-09-15** — botón «Cargar al animador» en cada card (dedupe puro `collectMissingFrameKeys` en frames.ts + decode en la UI por el mismo patrón canvas que `addLooseFiles`), reconstruye los frames faltantes en sueltos, duplica la anim en el Paso 3 y salta a Animar; suite 217 verdes; **Fase D cerrada ✅ validada por el usuario (D1–D5)**; **DATABASE.md alineado 2026-09-15** con schema v3 + audio F4.5 + cielo F4.7 + Sprite Tool F5 (árbol `proyecto.data` completo en §3.4.1, reglas de referencia a `asset`, casos `sprite.anim`/colores puros); **Fase E (⏳ pendiente — aplazada por el usuario 2026-09-15 hasta después del backend/DB; decidida 2026-09-15): colocar animaciones de sprites en entidades del editor (Entity Builder mínimo 6.4) con billboard garantizado** — `addSprite` con anim, botón "Colocar en el mundo", Inspector con dropdown de anims, reasignar a cualquier sprite, drag & drop de anim al viewport, validate exige billboard; **Fase F ✅ realizada 2026-09-18: tab «Mis Sprites» — sprites físicos de la cuenta en el Sprite Tool** (decisión del usuario: tab separada, no fusionada con la Biblioteca): `STEPS` gana la 5ª vista, `renderMySpritesStep()` lista `GET /api/assets?tipo=sprite` (thumb del blob público `assetUrl(id)`), «Cargar al animador» (decodifica el frame del asset y salta al Paso 3, key derivada del nombre con dedupe `_2/_3…`) y «Eliminar» con `confirm()` (DELETE por API; se avisa que los proyectos que usen la textura la pierden); la Biblioteca gana botón **Refrescar** (`refresh-cw`) para repintar sin cambiar de tab; **se eliminaron los sprites/animaciones mock** de `sample-project.ts` (el proyecto inicial arranca sin texturas ni anims — la Biblioteca muestra solo lo guardado de verdad; `landscape.test.ts` actualizado y `asset-api.test.ts` gana listado/borrado de sprites de la cuenta); cero cambios de schema ni de backend (`GET /api/assets?tipo=sprite`/`DELETE /api/assets/:id`/`asset.ruta` ya existían); Studio **258/258**; **Fase G ✅ realizada y validada por el usuario 2026-09-18: botón «Eliminar» en la Biblioteca — limpieza de residuos de mocks** (los `guard_idle`/`wolf_idle`/`potion_idle` que el usuario seguía viendo en su proyecto guardado): icono papelera (`trash`) en cada card → `confirm()` → `EditorState.removeSpriteAnim(name)` que borra la anim de `world.spriteAnims`, los sprites del mundo que la usaban (`npc_guardian`/`npc_lobo`/`prop_pocion`) y las texturas de sus frames huérfanas, con `saveCurrent(true)` y repintado; wiring `onDeleteAnim` en main.ts + tests en entities.test.ts (261 Studio); Studio **261/261** + typecheck OK; **Fase E1 ✅ (2026-09-18, Entity Builder mínimo 6.4)**: puente de colocación — `EditorState.addSprite(..., { anim })` persiste `sprite.anim` con billboard `true` (requisito E5), `EditorViewport.centerWorld()` proyecta el centro del viewport al suelo reutilizando el raycaster del picking, y `spriteTool.onPlaceSprite(tex, anim)` coloca con `snap` + `floorHeightAtPoint` (misma disciplina que Entidades) y selecciona el sprite para mover/escalar; tests en entities.test.ts → Studio **263/263** + 192 motor + typecheck OK; **E2 ✅ (2026-09-18)**: botón «Colocar en el mundo ▾» en Paso 3 y Biblioteca (menú con anims guardadas del proyecto vía `enabledPlaceAnims` en spriteTool/place.ts, testeada — solo anims con primer frame de textura string; color puro/frame inexistente no colocable), llama a `onPlaceSprite(tex, anim)` (E1); Studio **267/267** + typecheck + build OK; ❌ **E1+E2 REVERTIDOS el mismo día (directiva del usuario: «elimina el botón y el puente»)** — el flujo de colocar sprites nuevos desechables era el rumbo equivocado: las animaciones viven sobre ENTIDADES colocadas con la herramienta Entidades (tamaño + colisión), nunca sobre sprites sueltos. Se quitaron `addSprite(..., {anim})`, `centerWorld()`, `onPlaceSprite`, `place.ts`/`place.test.ts` y el botón «Colocar en el mundo ▾» (Paso 3, Biblioteca, CSS). El flujo REAL: **`assignEntityAnim(spriteId, animId)`** — la entidad adopta la anim por completo cuando la anim está guardada (escribe `sprite.anim`, cambia `tex` al PRIMER frame y ajusta `scale` a la altura de su caja de colisión; el billboard del motor ya escala uniforme → animación adaptada al tamaño de la entidad). Con la anim local del animador aún sin guardar (Paso 3) escribe solo `anim` (tolerante, no rompe Fase B). La Biblioteca lista las ENTIDADES por nombre (`entityName`, ej. «Lobo (sp_x)») con botón **«Asignar a entidad»** (main.ts filtra `sprite.entityType`). Tests: 3 nuevos en entities.test.ts (Studio **264/264** + 192 motor + typecheck + build OK). **Fix 2026-09-18 (bug en la validación: «asigno la anim pero la entidad no se ve al jugar»)** — causa raíz: al guardar una animación los frames suben a la API y `world.textures` gana claves NUEVAS, pero el reload del viewport comparaba solo la firma de `render` → camino barato (`setWorld`) que NO recodifica texturas nuevas (limitación de `Engine3D.setWorld`); `SpriteSystem` salta el sprite animado (textura ausente → `continue`) → invisible en editor y playtest. Fix: `worldTextureSignature()` en `viewport/renderSignature.ts` + `EditorViewport.reload` toma el camino caro (recrear motor que sí recarga texturas) cuando cambia `world.textures`; el esculpido/mover siguen baratos (no tocan texturas). Tests: 2 en `viewport-reload.test.ts` + 3 en `render-signature.test.ts` (Studio **269/269** + 192 motor + typecheck + build OK). **Fix 2026-09-18 (validación): sprites anclados al suelo** — `SpriteSystem` centraba el billboard en `pos.z`, con terrenos elevados la mitad del sprite quedaba enterrada y se veía a media altura de la caja de colisión (que sí usa base + h/2). Ahora `pos.z` = altura del **pie** (suelo): el billboard se dibuja apoyado con el centro en `pos.z + scale/2` (estáticos y animados) y el picking del viewport proyecta el mismo punto visual. Tests: `sprite-anchor.test.js` (4) + `stairs-sprites.test.js` actualizado (motor **196/196** + Studio 269 + typecheck + build OK). **Fix 2026-09-18 (asignación de anims a varias entidades: «solo una carga su sprite»)** — causa raíz: `assignEntityAnim`/`assignSpriteAnim` escribían `sprite.anim` aunque la animación NO existiera en `world.spriteAnims` (se documentaba como "tolerante", anim local del Paso 3), y el validador del contrato (`project-schema.js` l.204) marca ese proyecto como INVALIDO → `scheduleReload` (main.ts) abortaba SIN llamar a `viewport.reload()` → el viewport se congelaba y los sprites asignados no aparecían (ni el aldeano, ni los magos siguientes). El motor construye bien N billboards (sin deduplicar). Fix: ambas funciones devuelven `false` si la anim no está guardada (no escriben `anim` fantasma); `main.ts` y el Paso 3 avisan con toast claro «Pulsa Guardar en el Paso 3 antes de asignarla». El flujo correcto (cortar → definir → **Guardar** → asignar) no cambia. Tests: `multi-sprite-assign.test.ts` (3) Studio + `multi-sprite-anims.test.js` (3) motor + tests existentes actualizados (motor **199/199** + Studio **272/272** + typecheck + build OK). Quedan E3-E7 (Inspector con dropdown de anims, validate billboard obligatorio, drag & drop); **queda fuera: Asset Manager global, Publisher**) |
| F6 Sistemas RPG en TypeScript (Combate, IA, Inventario) | ⏳ Pendiente — **POST-DEMO**: el MVP v2 es demo técnica **sin combate** (`MVP_PLAN.md`); combate, IA e inventario aplazados hasta validar la demo del entorno |
| F7 Polish (Font Manager DOS, Loading, UI runtime) | ⏳ Pendiente |
| F8 Publicación local (HTML autónomo) | ⏳ Pendiente |
| F9 Escenas múltiples + transiciones | ⏳ Visión futura |
| F9+ **Editor de Escenas**: crear y conectar escenas en el editor (`scenes[]`, puertas de escena, transiciones) | ⏳ Pendiente |
| F8b **Exportación a escritorio (.exe)** — Tauri/Electron envuelve el HTML autónomo de F8 | ⏳ Pendiente |
| F10 **Optimización de rendimiento WebGL** (instancing, LOD, mesh combining, atlas, KTX2, mipmaps, culling, pooling, GC, resolución dinámica) | ⏳ Pendiente |
| **Re-apoyo dinámico de entidades al esculpir terreno** — elimina la limitación de F4+ (hoy las entidades re-apoyan solo al moverlas) | ⏳ Pendiente |
| **Puertas y Ventanas** (6.9) — manual y automática | ⏳ Pendiente |
| **Edificios pre-hechos** (6.10) — casas, granjas, castillos | ⏳ Pendiente |
| **Generador de paisaje aleatorio** (6.11) en el editor | ⏳ Pendiente |
| **Poblamiento de enemigos por entorno** (6.12) | ⏳ Pendiente |
| **Resolución de render configurable** en playtest y editor (factor 0.5×–2×) + UI de niebla atmosférica | ⏳ Pendiente |
| **Reloj interno del juego** en el motor (pausar/forzar hora, eventos por franja) — complemento de F4.7 | ⏳ Pendiente |
| **Cielo: import de sets de horizonte (SKY) desde el Asset Manager** — complemento de F4+ | ⏳ Pendiente |
| **Panel Debug / Performance** (6.14): FPS, memoria, VRAM, CPU, consola | ⏳ Pendiente |
| **F11 I18N — Internacionalización del Studio** (decisión 2026-09-16): se difiere **al final del roadmap** para centrar esfuerzos en la aplicación (C5 y fases siguientes). Diseño acordado: módulo ligero `t()` + locales `es/en/fr/de` (sin i18next); sin texto hardcodeado en NINGUNA capa; el `contract`/`code` de la API es agnóstico de idioma (los mensajes se localizan en el front vía `code`; `message` del server queda como fallback en español) | ⏳ Futura |

---

## 12. Arquitectura en dos capas (rector)

> **El proyecto se organiza en dos capas separadas que se comunican solo por datos.** El editor escribe `project.json`; el motor lo lee.

```
┌─ EDITOR (TypeScript + Vite)  ─── herramientas de creación ──────┐
│  Level Editor · Asset Manager · Entity Builder · Sprite Pipeline  │
└────────────────────────┬─────────────────────────────────────────┘
                         │  escribe / prepara DATOS (project.json + assets)
┌────────────────────────▼─────────────────────────────────────────┐
│  MOTOR DEL JUEGO (JS vanilla puro, aislado e independiente)       │
│  Procesa y renderiza: Three.js + sector system + física + audio   │
│  sin TypeScript, sin build, sin framework                         │
└────────────────────────┬─────────────────────────────────────────┘
                         │  lee el mismo project.json
              DEMO / JUEGO (consumidor)
```

### Reglas de la arquitectura de capas

- **El motor es 3D (Three.js):** render exclusivamente WebGL. No hay modo retro paralelo.
- **El motor es JS vanilla puro:** sin TypeScript, sin build, sin dependencias. Se abre directo.
- **El editor escribe datos:** el Level Editor construye `project.json` con sectores, paredes, entidades, texturas.
- **La lógica del juego se programa en TypeScript:** módulos TS que importan la API del motor y definen comportamiento (combate, IA, misiones, etc.). No se usa visual scripting como sistema principal.
- **El project.json v3 es el contrato:** vertices, sectores con `floorH`/`ceilH`, paredes con portales, ramps, sprites, textures.

---

## 13. Construcción del motor por fases (JS vanilla, desde cero)

### F1 — Motor de raycast base (JS vanilla, siguiendo a Lode)

Se reconstruye el raycaster del tutorial *"Raycasting"* de Lode's Computer Graphics Tutorial en **JavaScript vanilla puro**.

**Estructura:**
```
engine/
├── core/
│   ├── math.js          ← vectores, rotación (matriz 2x2), utilidades
│   ├── camera.js        ← posición 2D + dirección + plano de cámara
│   ├── dda.js           ← algoritmo DDA (hallar muro)
│   ├── projection.js    ← perpWallDist (sin efecto ojo de pez), lineHeight
│   ├── floorcasting.js  ← suelos/techos por scanlines
│   ├── zbuffer.js       ← Z-buffer 1D por columna
│   ├── textures.js      ← carga y mapeo de texturas
│   └── sprites.js       ← sprites billboard
├── Raycaster.js         ← clase principal: consume project.json → render
└── index.js             ← API público del motor
```

**Pasos completados:** 1-6 validados (raycaster sin textura → cámara → input → texturas → suelos/techos → z-buffer). F1 operativa.

### F2 — Verticalidad / 3D puro WebGL/Three.js

Migrar de raycaster Canvas a motor 3D real con Three.js. Se abandona el render por columnas y se adopta un pipeline poligonal: geometría por sectores con `floorH`/`ceilH`, cámara perspectiva, iluminación y texturas.

```
engine/
├── core/
│   ├── math.js          → utilidades (rotación 2D)
│   └── player.js        → posición (X,Y,Z), yaw/pitch, movimiento, colisión, step height, gravedad
├── three/
│   └── Renderer3D.js    → escena Three.js, mallas por sector, cámara, luces
├── Engine3D.js          → orquestador: carga, loop, API pública
└── index.js             → API pública: Engine3D, Player, Renderer3D
```

**Verificación:** demo con mundo 3D, subida a plataforma, caída a zona baja, muros/suelos/techos con alturas. Tests pasando.

### F2.5 — Motor de sectores poligonales (estilo Build/XnGine)

Evolutión a **sectores poligonales 2D extruidos en 3D**: paredes como segmentos, pisos/techos inclinados, rampas/escaleras poligonales, sprites billboard y física continua.

#### 1. Modelo de datos: `project.json` schema v3

```jsonc
{
  "meta": { "name", "schemaVersion": 3, "renderMode": "3d" },
  "camera": { "posX", "posY", "posZ", "yaw", "pitch" },
  "world": {
    "vertices": [ { "id", "x", "y" } ],
    "sectors":  [ { "id", "vertexIds", "floorH", "ceilH",
                     "floorSlope"?, "ceilSlope"?,
                     "floorTex"?, "ceilTex"?, "wallTex"? } ],
    "walls":    [ { "id", "a", "b", "sectorFront", "sectorBack"?, "tex"?, "portal"? } ],
    "ramps":    [ { "id", "type": "slope"|"stairs", "direction", "rise", "run", "tex"? } ],
    "sprites":  [ { "id", "tex", "pos": { "x", "y", "z" }, "scale", "billboard"? } ],
    "textures": { ... }
  }
}
```

#### 2. Geometría poligonal (`engine/three/WorldMesh.js`)

- Fan triangulation para sectores convexos, ear-clipping para cóncavos.
- Quads verticales para paredes (`floorH` a `ceilH`).
- Paredes con `sectorBack` actúan como portales (sin quad sólido).
- Soporte de `floorSlope`/`ceilSlope` para superficies inclinadas.
- Un `BufferGeometry` por sector y uno por pared.

#### 3. Rampas y escaleras poligonales

- **Rampas:** sector con `floorSlope` → superficie inclinada lisa.
- **Escaleras:** campo `ramps[]` con `type: "stairs"` → trama de peldaños (cara vertical + horizontal).

#### 4. Física continua contra sectores (`physics.js` + `collision.js`)

- Cápsula vertical del jugador (`height`, `radius`, `eyeOffset`).
- Colisión círculo-segmento contra paredes sólidas + vector de deslizamiento.
- Raycast al suelo para altura (sector plano, inclinado o escalera).
- `stepHeight` para desniveles; gravedad cuando no hay suelo.
- Colisión con techo.
- Point-in-polygon para cambio de sector por portales.

#### 5. Sprites billboard (`engine/three/SpriteSystem.js`)

- Cargar texturas desde `project.json`.
- Planos billboard que miran a la cámara.
- Posición 3D real, oclusión por z-buffer, escalado, transparencia.

#### 6. Tests obligatorios

- Triangulación fan de sector convexo.
- Extrusión de paredes desde vértices.
- Point-in-polygon para sector.
- Altura en punto de suelo inclinado.
- Colisión círculo-segmento.
- Deslizamiento al chocar con pared.
- Sprite billboard mira a cámara.

#### 7. Criterio de aceptación

La demo debe permitir: caminar entre sectores poligonales, subir rampa lisa, subir escalera de peldaños, ver sprite billboard, no caer fuera del mundo. Todos los tests pasando.

### F2.6 — Terreno procedural (✅ realizada)

Simplex noise + generador de grilla + texturas por pendiente.

### F4.5 — Audio Engine (Web Audio API) — fase de ruta crítica (§14)

El **audio es una fase propia de la ruta crítica**, previa al HITO (Vertical Slice): un juego retro-3D sin sonido no se siente completo (enemigo que ataca, puerta que abre, pasos). Se implementa en `engine/core/` (JS vanilla, sin Three.js) con **Web Audio API** (nativa del navegador, sin dependencias). Técnicas según la skill `audio-design` del repo.

#### 1. Arquitectura de buses (`engine/core/audio.js`)

- Un `AudioContext` global, creado/reanudado en el primer gesto del usuario (política de autoplay).
- Mezclador por **buses** (no por sonido individual): `Master ← { Music, SFX, Ambience, Voice }`, cada uno con su `GainNode`.
- **Ganancia en decibelios**, no lineal: mapear sliders `0..1` con `linear_to_db` (`linear_to_db(clamp(v, 1e-4, 1))`), para que el volumen percibido sea logarítmico.
- **Headroom**: el Master debe picoar por debajo de 0 dBFS para evitar clipping; limiter de seguridad en Master.
- **SFX one-shot**: `AudioBufferSourceNode` + `start()`, se auto-destruye al terminar (`onended`), o pool de nodos reutilizables.
- **Música en loop**: `source.loop = true`; crossfade entre tracks con rampas de ganancia (`linearRampToValueAtTime`).

#### 2. Sonido espacial 3D

- `PannerNode` con `panningModel: 'HRTF'` para posicionar sonidos en el mundo.
- `distanceModel: 'inverse'`, `refDistance`, `rolloffFactor` para atenuación por distancia.
- Cada entidad/sprite con `audio[]` espacial se enlaza a su posición 3D; el panner se actualiza al mover la cámara/jugador.

#### 3. Ducking (sidechain) — la música baja bajo diálogos/impactos

- Compresor con sidechain en el bus Music, o rampa de ganancia: al iniciar diálogo/impacto, bajar `Music` unos ~12 dB con `attack` rápido (~10 ms) y `release` lento (~300-500 ms) para que se recupere suave, sin "pumping".
- Alternativa sin middleware: tween/cambiar el bus de Music a un `target_db` y volver al final.

#### 4. Variación de SFX — evitar el "machine gun"

- Aleatorizar `playbackRate`/pitch ±~6 % y volumen ±~20 % por disparo.
- Pools de muestras (varias tomas) por sonido: pasos, golpes, puertas.

#### 5. Música adaptativa (`engine/core/music.js`)

- **Vertical layering**: N stems sincronizados (base, batería, tensión) que arrancan juntos y solo cambian sus volúmenes por intensidad (0 calmado … 2 combate); fades de ~0.5-1.5 s. Cambia intensidad sin perder sincronía.
- **Horizontal re-sequencing** (opcional): secciones (intro, loop A, loop B, combate, outro) con cambio cuantizado al siguiente límite de barra/frase.
- **Intensidad** desde el estado del juego, suavizada (`lerp`) y con histéresis para que no oscile: `intensity_from_state(enemies_near, player_hp01)` → `level_from_intensity`.
- Sincronizar eventos de juego a la **pista del reloj de audio**, no al frame: `seconds_per_beat = 60 / BPM`, cuantizar a la siguiente barra.

#### 6. Integración en `project.json`

Los datos de audio viven en el `audio[]` del schema (§5): `{ id, src, loop, volume, spatial }`, ampliado con `bus` y `musicLayers` para música adaptativa. El **motor lee** el `audio[]`; la **demo/Studio escribe** los datos. Sin duplicar lógica. (El schema se amplía en la fase de implementación, no ahora.)

#### 7. Tests obligatorios

- `test/engine/audio.test.js`:
  - `linear_to_db` mapea 0→−∞, 0.5→≈−6 dB, 1→0 dB (y `db_to_linear` inverso).
  - Un one-shot se auto-destruye al terminar (`onended` → free/pool).
  - Cambio de intensidad → fades de los stems correctos (nivel 1 añade batería, nivel 2 añade tensión).
  - `seconds_per_beat` y `time_until_next_beat` correctos para un BPM dado.
  - Test de ducking: el bus de Music baja al activar ducking y vuelve al desactivar.

#### 8. Criterio de aceptación

La demo debe: reproducir música en loop al cargar; sonar pasos/puerta/impacto con variación y espacialidad 3D; bajar la música (ducking) al iniciar un diálogo; y cambiar la intensidad musical (layers) al entrar en combate. Todos los tests pasan.

---

## 14. Fases del proyecto (Ruta Crítica)

| Fase | Entregable | Depende de | Criterio de aceptación |
|------|-----------|-----------|------------------------|
| **F1** | Motor de raycast base JS vanilla | — | Mundo raycast con texturas y sprites |
| **F2** | Verticalidad/3D sobre motor F1 | F1 | Plataforma elevada, escaleras, objetos a distinta altura |
| **F2.5** | Motor de sectores poligonales | F2 | Sectores con rampas, portales; tests pasando |
| **F3** | Studio MVP: Level Editor Mínimo (Vite+TS) | F2.5 | Pintar mapa con sectores, guardarlo en project.json |
| **F4** | Studio: Herramientas de edición 3D (Level Editor interactivo) | F3 | Editar vértices/paredes/sectores/sprtites con el ratón en el viewport orbit; live reload |
| **F4.5** | **Audio Engine (Web Audio API)** | F2.5 | Buses y SFX espacial; música adaptativa suena al cambiar de zona/combate |
| 🚀 **HITO** | **DEMO FUNCIONAL (Vertical Slice)** | **F4 + F4.5** | **Abrir Studio, pintar nivel con sectores y entidades, dar Playtest. El core está completo.** |
| **F5** | Asset Pipeline Completo (Asset Manager, Sprite Pipeline) | HITO | Sprite animado importado y recortado aparece en la demo |
| **F6** | Sistemas RPG en TypeScript (Combate, IA, Inventario) | F5 | Enemigo persigue y ataca; loot al inventario |
| **F7** | Polish Visual (Font Manager DOS, Loading, UI runtime) | F5 | HUD retro, pantalla de carga |
| **F8** | Publicación local (HTML autónomo) | F7 | Exportar juego a HTML jugable sin servidor |
| **F9** | **Editor de Escenas** + sistema de escenas múltiples y conexión entre ellas (`scenes[]`, puertas de escena, transiciones, viaje) | F8 | ≥2 escenas creadas/editadas en el Studio con viaje entre ellas |
| **F8b** | Exportación a escritorio (**.exe** vía Tauri/Electron sobre el HTML autónomo de F8) | F8 | Un .exe instalable que abre el juego sin navegador |
| **F10** | Optimización de rendimiento WebGL (instancing, LOD, mesh combining, atlas, compresión KTX2, mipmaps, culling, pooling, GC, resolución dinámica) | F9 | La demo mantiene ≥60 FPS con decenas de entidades y texturas grandes |
| **F11** | **I18N — Internacionalización del Studio** (módulo `t()` + locales `es/en/fr/de`, sin dependencias; sin texto hardcodeado en toda la aplicación; `code` de API agnóstico de idioma — los mensajes se localizan en el front, `message` del server como fallback) | F10 (fuera de ruta crítica) | Toda la UI del Studio traducible sin literales en el código |

### Sobre las fases de sistemas RPG

Los sistemas de combate, inventario, magia, diálogos, misiones y economía se implementan como **módulos TypeScript** que consumen la API del motor, no como editores visuales. Cada sistema es un archivo `.ts` con su lógica, tipos y tests:

- `src/game/combat.ts` — fórmulas de daño, armas, proyectiles, knockback
- `src/game/inventory.ts` — items, equipamiento, peso, stackeable
- `src/game/ai.ts` — FSM/behavior trees, patrulla, persecución, ataque
- `src/game/dialogue.ts` — árboles de diálogo con condiciones
- `src/game/quests.ts` — etapas, condiciones, recompensas
- `src/game/magic.ts` — hechizos, mana, cooldowns, efectos
- `src/game/economy.ts` — tiendas, moneda, restock
- `src/game/progression.ts` — clases, atributos, skills, XP

Esto permite iterrar más rápido:写代码, depurar, testear — sin la fricción de un editor visual.

---

## 15. Deuda técnica prioritaria del motor (bloqueante para avanzar)

> **🚫 Bloqueo de avance:** no se inicia ninguna fase posterior a **F2.5** (Studio TS/Vite, Level Editor, etc.) hasta que los items críticos y altos de esta sección estén resueltos, testeados y validados. El motor actual funciona, pero su deuda técnica haría progresivamente más caro y frágil construir el Studio encima.

### 15.1 Items críticos (deben resolverse antes de cualquier avance)

| # | Problema | Archivo(s) principal(es) | Solución esperada | Estado |
|---|---|---|---|---|
| C1 | `Engine3D.update()` no ejecuta la física de sectores; la demo la llama a mano. | `engine/Engine3D.js`, `demo/main.js` | `Engine3D.update(input, dt)` debe orquestar `moveWithSectorCollision` + `updateVerticalSector`. | validada |
| C2 | El índice sectorial se reconstruye en cada substep/frame. | `engine/core/physics.js` | Cachear `{ vertexMap, walls }` en `Engine3D.load()` y pasarlo a la física. | validada |
| C3 | Un draw call por superficie (suelo/techo/pared). | `engine/three/WorldMesh.js` | Mergear geometrías por textura/material. | validada |
| C4 | Sin tope de `dt` en el motor. | `engine/Engine3D.js`, `engine/core/physics.js` | Cap `dt` y clamp de substeps para evitar congelamiento. | validada |
| C5 | Movimiento separado por ejes (X, luego Y). | `engine/core/physics.js` | Mover como vector único por substep. | validada |
| C6 | Sin colisión con techos. | `engine/core/physics.js`, `engine/core/player.js` | Añadir altura de jugador y clamp contra `getCeilHeightAt`. | validada |

### 15.2 Items de alta prioridad (resolver junto con los críticos)

| # | Problema | Archivo(s) principal(es) | Solución esperada | Estado |
|---|---|---|---|---|
| H1 | `WorldMesh.clear()` no elimina sprites. | `engine/three/WorldMesh.js` | Incluir `isSprite` o agrupar mundo en un `Group` dedicado. | validada |
| H2 | Escaleras sin colisión horizontal. | `engine/core/physics.js`, `engine/core/stairs.js` | Reutilizar `resolveSegmentCollision` con `getStairSegments`. | validada |
| H3 | Geometría de paredes reconstruye mapa de vértices y hace `indexOf`. | `engine/three/SectorGeometry.js` | Pasar vertex map e índices pre-computados. | validada |
| H4 | `computeVertexNormals()` innecesario en superficies planas. | `engine/three/SectorGeometry.js` | Normales analíticas; eliminar cálculo del path caliente. | validada |
| H5 | Sin lifecycle de resize/dispose. | `engine/three/Renderer3D.js`, `engine/Engine3D.js` | Añadir `resize(w,h)` y `dispose()`. | validada |
| H6 | API pública demasiado amplia. | `engine/index.js`, `engine/Engine3D.js` | Surface mínima: `Engine3D`, `Player`, utilidades de datos. | validada |
| H7 | Faltan tests de física vertical v3. | `test/engine/` | Tests de `updateVerticalSector`, techo, `Engine3D.update`. | validada |
| H8 | Schema v2 convive como ciudadano de primera clase. | `engine/core/collision.js`, `engine/core/physics.js`, `engine/three/WorldMesh.js` | Deprecar v2; conservar solo migrador si es necesario. | validada |
| H9 | Carga de texturas secuencial + mutación de texturas en `makeMaterial`. | `engine/three/textures.js` | `Promise.all` en carga; setear filtros una sola vez. | realizada |

### 15.3 Items de prioridad media

- ✅ UVs configurables (`textureRepeat`/`uvScale`) en schema v3.
- ✅ Índice espacial para `getSectorAt` (BVH de bounding boxes).
- ✅ `getSectorAtOrNearest` más robusto.
- ✅ Gravedad basada en velocidad (`velocityZ`).
- ✅ Validador ligero de `project.json` al cargar.
- ✅ Renombrar `raycaster.test.js` → `player.test.js`.
- ✅ Manejo de `webglcontextlost`.

### 15.4 Plan de ejecución

#### Fase A — Física integrada y robusta ✅ Realizada
- Integrar `moveWithSectorCollision` + `updateVerticalSector` en `Engine3D.update()`.
- Cap `dt`, clamp de substeps, movimiento como vector único, colisión con techos.
- Cachear índice sectorial.

#### Fase B — Render eficiente y lifecycle ✅ Realizada
- Mergear geometrías por textura/material.
- Normales analíticas, cachear vertex map.
- Limpiar sprites/luces en `WorldMesh.clear()`.
- `Renderer3D.resize()` y `Engine3D.dispose()`.

#### Fase C — API pública limpia y schema v3 primero ✅ Realizada
- Reducir exports de `engine/index.js`.
- Validador de `project.json`.
- Eliminar schema v2.

#### Fase D — Física y geometría avanzada (parcial) ✅
- Triangulación robusta (ear-clipping), colisión horizontal escaleras, BVH, UVs, gravedad por velocidad.

#### Fase E — Polish y producción (parcial) ✅
- Leer settings de project.json, carga de texturas paralela, cache de texturas de color, manejo de webglcontextlost.
- **Corrección 2026-09-18 (F5 Sprite Tool / Biblioteca):** asignar una anim a una entidad reconstruye el billboard — `WorldMesh.applyHeightsIfOnlyChange` ahora exige rebuild si cambió cualquier sprite (`anim`/`tex`/`scale`/`pos`). Antes el reload en vivo solo miraba alturas, el sprite animado nunca se materializaba y la entidad «desaparecía» en el playtest (solo se veía su caja de edición, oculta en modo juego).

### 15.5 Decisiones pendientes

1. **¿Deprecar schema v2 (grid) ahora?** Recomendación: **sí**. Reducir superficie a mantener.
2. **¿Mergear geometrías manual o con `BufferGeometryUtils`?** Depende de si se quiere evitar la dependencia de `three/addons/`.
3. **¿Input por parámetro o estado interno?** Recomendación: **por parámetro** (`Engine3D.update({ dirX, dirY, speed }, dt)`).
4. **Tipos del contrato en el Studio** (deuda 2026-09-16): `contract/project-schema.d.ts` es la fuente única del validador (JS), pero el Studio aún modela su documento con tipos `Editable*` propios en `editor/types.ts`. Unificar: que el Studio consuma los tipos de `contract/` (alias `@contract/*`) en lugar de duplicar el schema.

### 15.6 Criterio de salida (para desbloquear F3)

- [x] `Engine3D.update()` orquesta física sin que la demo toque funciones internas.
- [x] Tests de física vertical y `Engine3D.update` pasando.
- [x] Draw calls reducidos (merge por material).
- [x] Sin fugas de memoria GPU (`dispose` + `clear`).
- [x] Schema v2 eliminado; API pública mínima.
- [ ] La demo sigue jugable: portales, rampas, escaleras, sprites, paredes sólidas.
- [x] Triangulación robusta para sectores cóncavos.
- [x] Leer settings de project.json en Renderer3D.
- [x] Cache de texturas de color.

### 15.7 Optimización de rendimiento pendiente (F10) — checklist

| Área | Técnica | Estado |
|---|---|---|
| Geometría | **Instancing** (`InstancedMesh`) para objetos repetidos (árboles, antorchas, proyectiles) — un draw call por tipo | ⏳ |
| Geometría | **LOD** (`THREE.LOD`) para reducir polígonos de modelos lejanos | ⏳ |
| Geometría | **Mesh combining** de estáticos que comparten material en una sola mesh (C3 merge ya lo hace por material; falta fusionar en una sola malla) | ⏳ |
| Texturas | **Atlas de texturas** (combinar imágenes pequeñas en una sola para reducir cambios de material) | ⏳ |
| Texturas | **Potencias de 2** (512×512, 1024×1024, 2048×2048) para rendimiento óptimo del navegador | ⏳ |
| Texturas | **Compresión KTX2 + Basis Universal** (reduce drásticamente uso de VRAM) | ⏳ |
| Texturas | **Mipmapping** (H9 filtros ya seteados una vez; falta generar versiones menores para objetos lejanos) | ⏳ |
| Shaders | Cálculos pesados en **vertex shader**; evitar `if/else` (usar `clamp`, `step`, `mix`); precisión `lowp`/`mediump` cuando sea posible | ⏳ |
| Render | **Frustum culling** (Three.js lo hace por objeto; verificar que los sectores no excedan `far`) | ✅ base |
| Render | **Occlusion culling** de sectores y muros completamente tapados | ⏳ |
| Render | **Resolución dinámica** (reducir canvas temporalmente si FPS cae, restaurar cuando se estabilice) | ⏳ |
| Memoria | **Evitar GC stutter**: no crear `new Vector3()` u objetos en el game loop; reutilizar buffers | ⏳ |
| Memoria | **Object pooling** para enemigos y proyectiles: desactivar/reactivar en vez de crear/destruir | ⏳ |
| Memoria | **LOD de audio**: descargar buffers lejanos; unload de samples no usados | ⏳ |

> Referencias: [Unity WebGL Optimization](https://discussions.unity.com/t/webgl-optimization-tips-tricks/1538063), [Emscripten Optimizing-WebGL](https://emscripten.org/docs/optimizing/Optimizing-WebGL.html)
