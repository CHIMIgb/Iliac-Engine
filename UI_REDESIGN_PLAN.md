# UI_REDESIGN_PLAN.md — Rediseño UI/UX completo del Studio ("Calm Dark")

> **Objetivo:** rehacer la UI/UX del Studio al completo con un lenguaje visual **suave, simple de entender, bello y profesional**, conservando el modo oscuro.
> **Decisión (2026-12-14, usuario):** todo **vanilla CSS/TS** — **Tweakpane queda CANCELADO** (su fase del ROADMAP se da por absorbida por este plan). Sin dependencias nuevas, sin backend, sin tocar lógica: las funciones deben quedar idénticas.
> **Protocolo:** F1–F6 en orden; cada fase se marca `realizada` aquí y en `ROADMAP.md §11`, el usuario la valida visualmente (smoke) y solo entonces pasa a `validada` y a la siguiente fase.

---

## 1. Dirección de diseño elegida (investigación 2025–2026)

**"Calm Dark" estilo Linear/Raycast** — el lenguaje dominante de las herramientas de desarrollo profesionales:

| Principio | Qué significa aquí |
|---|---|
| **Elevación por luminancia** | La profundidad NO viene de sombras ni bordes duros: viene de una **escalera de superficies** donde cada nivel es un pelín más claro que el anterior (Linear lo llama "luminance stacking"). |
| **Bordes hairline** | Bordes translúcidos de baja opacidad que delinean sin separar; desaparecen los bordes sólidos `#313244`. |
| **Un solo acento, disciplinado** | `--accent-primary` (#89b4fa) solo en acción primaria, foco, activo y selección. Los semáforos solo para estados. |
| **Sombras solo en lo flotante** | Modales, popovers y toasts: sombra difusa amplia + hairline (estilo Raycast). Todo lo anclado: cero sombras. |
| **Tipografía con jerarquía** | Pesos 400/500/600 (ya cargados), títulos 13/600 con letter-spacing ligero, labels 11 muted, valores en mono. |
| **Respiración con densidad** | Toolbar denso (es una herramienta), modales/paneles con padding generoso. Densidad de motor conservada. |
| **Micro-movimiento** | Transiciones 120–160 ms ease-out; entradas de modales/popovers/toasts con fade + slide de 4 px; focus ring suave consistente. |

Descartadas: bento grids (dashboards), glassmorphism/blur (ruidoso y caro junto al canvas WebGL).

## 2. Lenguaje visual (spec de tokens)

**Escalera de superficies (5 niveles, de oscuro a claro):**

```css
--bg-canvas:   #11111b;  /* página, detrás de todo (hoy --bg-input) */
--bg-panel:    #181825;  /* paneles, cards, toolbar */
--bg-surface:  #1e1e2e;  /* superficie sobre panel: inputs llenos, cards internas */
--bg-elevated: #24243a;  /* flotantes: modales, popovers, menús (nuevo) */
--bg-input:    #11111b;  /* campo de texto hundido */
```

**Bordes:** `--border-hairline: rgba(205, 220, 244, 0.08)` (normal) y `0.14` (fuerte/hover). El foco usa el acento con alpha.

**Radios:** `--radius-sm: 4px` (controles pequeños) · `--radius-md: 6px` (botones, inputs) · `--radius-lg: 10px` (cards, modales, popovers).

**Sombra flotante única:** `0 16px 40px rgba(0,0,0,0.45), 0 0 0 1px var(--border-hairline)` (inset hairline vía box-shadow, patrón Raycast).

**Motion:** `--dur-fast: 120ms` · `--dur-base: 160ms` · `ease-out`. Focus ring: `0 0 0 2px color-mix(in srgb, var(--accent-primary) 35%, transparent)`.

**Contraste:** texto primario #cdd6f4 sobre cualquiera de las 5 superficies cumple AA; los muted se usan solo en secundario.

## 3. Reglas duras (toda fase)

1. **Cero cambios de lógica**: solo CSS y DOM presentacional. Ningún handler, ruta de datos ni API cambia.
2. **Backend intocable.** Motor intocable. Las funciones del editor quedan idénticas.
3. Sin dependencias nuevas; iconos solo lucide; cero emojis; solo tokens de `DESIGN.md`.
4. Al cerrar cada fase: `studio:typecheck` + `studio:test` (289/289) + `studio:build` verdes, `DESIGN.md` actualizado, estado aquí + `ROADMAP.md §11`.
5. El smoke visual del usuario es obligatorio entre fases.

## 4. Fases

### F1 · Tokens y base `✅ Realizada (2026-12-14 — pendiente validación del usuario)`
- [x] Escalera de superficies + hairline + radios + sombra flotante + tokens de motion en `styles/tokens.css`.
- [x] Fix de paso: `--font-mono` se usaba en sprite-tool.css sin estar definida → alias de `--font-code`.
- [x] `DESIGN.md §2` reescrito con la nueva spec de tokens.
- [ ] Impacto global inmediato sin tocar selectores de componentes (los componentes siguen con sus variables). ← a validar en el smoke
- Criterio: la app cambia de "sensación" con solo tokens; nada roto.

### F2 · Shell `✅ Realizada (2026-12-14 — pendiente validación del usuario)`
- [x] Toolbar: bordes y separadores hairline (fuerte para separadores de grupo), nombre del proyecto con más jerarquía.
- [x] Statusbar: discreta y técnica — JetBrains Mono 10px, muted, separadores hairline.
- [x] Panel derecho y viewport chrome con hairline.
- [ ] Botones del toolbar con estados suaves → **movido a F3** (viven en `components.css`, su archivo; evitar doble toque).
- Criterio: shell profesional; herramientas intactas.

### F3 · Componentes `✅ Realizada (2026-12-14 — pendiente validación del usuario)`
- [x] Botones unificados (`primary/secondary/ghost/danger/icon`) con estados completos (hover/active/focus-visible/disabled), radios 6 px, transiciones con tokens; activo del toolbar = tinte suave del acento (calm).
- [x] Panel colapsable: hairline + title con letter-spacing 0.6px.
- [x] Toasts: fondo `bg-elevated` + hairline + `shadow-float`, **icono lucide por tipo** (`ui/Toast.ts`); los semáforos ya no pintan el fondo entero.
- [x] Inputs con focus ring suave; kbd con hairline; hover de scrollbar más visible.
- Criterio: coherencia total en controles.

### F4 · Modales y overlays `✅ Realizada (2026-12-14 — pendiente validación del usuario)`
- [x] `.modal` a `bg-elevated` (nivel 3 de la escalera) + hairline + `shadow-float` + radio 10 px; header/footer hairline.
- [x] Entrada animada: fade del overlay + slide/scale 6px de la card (tokens de motion); overlay más suave (0.55).
- [x] Selector de entidades a `bg-elevated` + sombra flotante.
- [x] DungeonBrowser: selección activa con tinte del acento (coherente con toolbar activo).
- [x] Mis proyectos: cards hairline + radio 6 px + transición; toast container a z-index 1300 (encima de modales — bug latente corregido).
- [x] Login alineado de paso (su card reutiliza `.modal`).
- Criterio: overlays consistentes; login no destaque por ser distinto.

### F5 · Sprite Tool y popovers de herramienta `✅ Realizada (2026-12-14 — pendiente validación del usuario)`
- [x] Tabs con transición; dropzone con hover de tinte del acento.
- [x] Inputs y number inputs: radio 6 px + focus ring suave (coherente con `.input` de F3).
- [x] Segmentos Auto|Manual y anim-item activos con **tinte calm del acento** (antes relleno azul sólido).
- [x] Cards de Biblioteca/anim-list/thumbs a `bg-surface` + hairline + hover; drag & drop con focus ring.
- [x] **Popovers de Cielo/Audio/Terreno**: el skin inline (paleta vieja) extraído a la clase `.tool-popover` en `modals.css` — `bg-elevated` + sombra flotante + radio 10 px; `ToolManager` solo fija posición y min-width.
- [x] Densidad conservada (sin cambios de tamaños de control).
- Criterio: la herramienta más compleja se ve nativa del sistema.

### F6 · Pulido transversal `✅ Realizada (2026-12-14 — pendiente validación del usuario)`
- [x] `:focus-visible` global con `--focus-ring` (mismo token que `.btn`/`.input` — sin doble anillo).
- [x] **Auditoría AA real** (WCAG, script de luminancia): 13 pares texto/superficie verificados. Único fallo: `text-muted #6c7086` (3,1–3,8:1 en texto pequeño) → **subido a `#8b93ab`** (4,94:1 en la peor superficie, `bg-elevated`); jerarquía con `secondary` preservada (6,8 vs 4,9 en elevated).
- [x] Limpieza: cero hex literales fuera de tokens.css (los `#ffffff/#000000` de `color-mix` son anclas neutras de aclarar/oscurecer, aceptados), cero sombras literales viejas, `cssText` restantes en ToolManager son solo `var()` y posición.
- [x] Estados vacíos ya amables (Biblioteca/Mis Sprites/Mis proyectos tienen mensajes de contexto).
- [ ] Revisión smoke completa de todas las vistas ← a validar por el usuario (cierra el plan).
- Criterio: cierre del plan; `DESIGN.md` refleja el sistema final.

## 5. Riesgos

- **Regresión visual** por cascada de tokens → mitigado: cada fase es smokeable de forma aislada y reversible (un commit por fase).
- **Densidad de herramientas**: "suave" no puede romper la ergonomía del editor denso → F2/F5 conservan tamaños; solo cambia el skin.
- **AA**: los muted/hairline nuevos deben pasar contraste → auditoría en F6.
- El rediseño re-pinta la visual de fases ya `validada` del ROADMAP (por orden expresa del usuario); las funciones no se tocan.

## 6. Fuera de alcance

- Backend, motor, `contract/`, lógica de herramientas, Sprite Tool **Fase E3–E7** (sigue su propio plan), i18n (F11), guardado/exportación.
- Tweakpane: **cancelado por decisión del usuario** (todo vanilla); `DESIGN.md §10` queda como registro histórico.

## 7. Verificación por fase

```bash
npm run studio:typecheck && npm run studio:test && npm run studio:build
```
+ smoke manual de la fase (el usuario). Motor y server: sin cambios → sus suites no se tocan.
