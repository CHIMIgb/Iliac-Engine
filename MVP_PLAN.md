# MVP_PLAN.md — Demo jugable (Vertical Slice) con alcance moderado

> **Objetivo:** cerrar la pregunta "¿es divertido?" con la **demo más pequeña posible**, aprovechando que motor, editor, assets pipeline y backend ya existen.
> **Decisión (2026-12-14, usuario):** el MVP pasa a ser el **camino crítico del ROADMAP** (es la versión recortada del HITO). Todo lo que no entre aquí queda aplazado a post-demo (F6 completo, F7–F11).
> **Protocolo:** M1–M5 en orden; cada fase se marca `realizada` aquí y en `ROADMAP.md §11`, el usuario valida (playtest) y solo entonces `validada`.

---

## 1. Definición del MVP (una frase)

> **Un nivel autoral de ~100 m con 4–6 enemigos de 2 tipos del catálogo actual, combate melee (atacar, recibir daño, knockback), vida del jugador con muerte/reintento, y un objetivo de "llegar a la salida" — jugable desde el playtest (F5) con pantallas de Victoria/Derrota.**

## 2. Decisiones tomadas (recomendaciones adoptadas)

| Pregunta | Decisión |
|---|---|
| ¿Foco del ROADMAP? | **Sí** — el MVP sustituye al "HITO" como camino crítico; F6 completo/F7–F11 → post-demo. |
| ¿Objetivo de la demo? | **"Llegar a la salida"** (`objective.type:'reach'`): da forma de partida (inicio → recorrido con enemigos → salida). El contrato admite también `kill` (trivial), pero la demo usa `reach`. |
| ¿Stats editables? | **Defaults por tipo, cero editor nuevo** (media sesión ahorrada). El inspector de stats llega después (candidato: E3 del Sprite Tool, post-demo). |
| ¿Dónde vive el gameplay? | **En el motor, JS vanilla** (`core/combat.js`, `core/ai.js`), dirigido por datos del `project.json`. La capa TS de juego (F6 completo) sigue siendo el destino post-demo — esto no la mata, la reordena. |

## 3. Alcance

**Entra:** combate melee del jugador (atacar, recibir daño, knockback, hit feedback) · IA básica de 2 tipos (vigilaria→perseguir→atacar→muerto, por timers, sin pathfinding) · vida del jugador con pantalla de muerte y reintento · objetivo `reach` con pantalla de Victoria · HUD mínimo (barra de vida + contador de enemigos, patrón `CompassOverlay`) · 1 nivel autoral · kit de game feel barato (flash al golpe, hit-stop corto, sonido de golpe con el audio engine existente).

**Queda aplazado explícitamente (post-demo):** inventario, diálogos, misiones, economía, progresión, hechizos (F6 completo) · Asset Manager completo · Sprite Tool E4/E6/E7 (E3-inspector de stats, candidato post-demo) · F7 completo (loading: un texto basta) · F8/F8b HTML/.exe y Publisher · F9/F9+ multi-escena · F10 optimización completa (se toca solo si el playtest lo pide) · F11 i18n · panel debug, puertas/ventanas, edificios, paisaje aleatorio, biomas · todo pulido de UI nuevo (congelado).

## 4. Cambios de contrato (aditivo, compatible con v3)

```jsonc
// sprites[] — campo OPCIONAL stats; sin stats (o sin kind) = entidad
// decorativa: NO participa en combate (no rompe demos/proyectos viejos).
"sprites": [{
  "id": "e1", "entityType": "goblin", "anim": "goblin_walk",
  "pos": { "x": 40, "y": 30, "z": 0 },
  "stats": { "kind": "enemigo", "hp": 30, "damage": 10, "speed": 2.5 }
},
{
  "id": "salida", "entityType": "salida", "kind": "salida"  // meta del objetivo
}]
```

```jsonc
// world — OPCIONALES; ausentes = demo sin combate (comportamiento actual)
"player": { "maxHealth": 100 },
"objective": { "type": "reach", "targetId": "salida" }   // o { "type": "kill", "count": 5 }
```

- Validador (`contract/`): tipos y rangos (hp>0, damage>=0, speed>0, kind enum). **Un único validador** — el Studio y el server lo heredan.
- Defaults: si `stats` existe sin algún campo → default del catálogo del editor por `entityType`; si `entityType` desconocido → defaults internos del módulo.

## 5. Arquitectura del gameplay (invariantes intactas)

- `engine/core/combat.js` (puro, sin Three): resolución de ataque del jugador (distancia + ángulo de mira), daño, knockback vector, muerte de entidad. Testeable con `node --test`.
- `engine/core/ai.js` (puro): FSM por entidad `{ estado: 'vigilaria'|'perseguir'|'atacar'|'muerto' }` con timers y dirección hacia el jugador; usa la colisión sectorial existente (`moveWithSectorCollision`) — sin pathfinding, nivel abierto por diseño.
- `engine/three/` solo presentación: flash de daño (tint del sprite), quitar el billboard al morir (SpriteSystem ya lo soporta), HUD de vida + contador (nuevo overlay, patrón `CompassOverlay`), pantallas Victoria/Derrota (overlay HTML).
- `Engine3D.js` SOLO orquesta: en modo **playtest** (game) instancia el sistema de combate/IA y llama `update(dt)`; en modo editor **no existe combate** (las entidades son cajas, como hoy).
- Sonido de golpe/daño vía el audio engine existente (`core/audio.js`, SFX one-shot con variación ya implementados).

## 6. Fases

### M1 · Contrato y stats `⏳ Pendiente`
- [ ] `contract/project-schema.js`: `stats`, `player`, `objective` opcionales + validación (tipos/rangos).
- [ ] Defaults por `entityType` (catálogo del editor) centralizados en un módulo puro.
- [ ] `project-schema.d.ts` + docs (`ARCHITECTURA.md` §3, `ENGINE_COMPONENTS.md` §4).
- [ ] Tests: contrato acepta/rechaza + defaults.
- Criterio: proyectos viejos siguen validando igual (aditivo).

### M2 · Combate `⏳ Pendiente`
- [ ] `core/combat.js`: ataque (alcance+ángulo), daño, knockback, muerte de entidad, evento de golpe.
- [ ] Conexión en `Engine3D` SOLO en game mode (input de ataque: clic/E).
- [ ] Flash de daño + hit-stop corto + sonido (game feel mínimo).
- [ ] Tests: `test/engine/combat.test.js` (alcance, daño letal, knockback, entidad decorativa inmune).
- Criterio: en playtest puedo golpear a una entidad y muere con feedback.

### M3 · IA básica `⏳ Pendiente`
- [ ] `core/ai.js`: FSM vigilaria→perseguir→atacar→muerto por timers; daño al jugador al atacar.
- [ ] 2 perfiles de enemigo del catálogo (lento/tanque y rápido/débil) vía defaults.
- [ ] Muerte del jugador → pantalla "Has muerto" + Reintentar (recarga el mundo).
- [ ] Tests: `test/engine/ai.test.js` (transiciones, timers, no persigue sin stats).
- Criterio: en playtest los enemigos me persiguen, atacan y puedo morir.

### M4 · Objetivo, HUD y pantallas finales `⏳ Pendiente`
- [ ] `objective reach`: detección de llegada al sprite objetivo → pantalla "Victoria" + Reiniciar.
- [ ] HUD: barra de vida + contador (overlay, patrón brújula).
- [ ] Docs de motor actualizados (`ENGINE_COMPONENTS.md`).
- Criterio: una partida completa (ganar y perder) desde el playtest.

### M5 · Nivel de demo, balance y game feel `⏳ Pendiente`
- [ ] Nivel autoral ~100 m: inicio → pasillo/galería con 4–6 enemigos de 2 tipos → salida marcada.
- [ ] Balance de hp/daño/velocidad y ritmo de encuentro (pausa entre grupos).
- [ ] Iteración de game feel con el usuario (velocidad de golpe, knockback, feedback).
- [ ] Smoke completo: ganar, perder, reintentar, guardar el nivel en la nube.
- Criterio: **el usuario juega la demo completa y valida** — esto marca el HITO.

## 7. Riesgos

1. **IA sin pathfinding se atasca en muros** → nivel abierto (arena/galería), pocos obstáculos entre enemigo y jugador; la colisión sectorial existente ya resuelve deslizarse por paredes.
2. **Combate sordo** → es el riesgo real; M5 es una fase entera de iteración, no un extra. Kit barato primero (flash/hit-stop/sonido), refinado en playtest.
3. **Re-engordar el alcance a mitad** (los stats invitan a inventario…) → prohibición explícita: nada fuera de §3 sin una nueva decisión del usuario.
4. **Arte de Daggerfall**: aceptable para validar la demo en local; publicar sigue bloqueado hasta resolver arte propio/licenciado.
5. **BD sin backup** → un `pg_dump` diario (script de 5 líneas) antes de empezar M2; no es parte del gameplay pero evita repetir la pérdida de `iliac_engine`.

## 8. Fuera de alcance (duro)

Todo lo de §3 "aplacado". En particular: **ni un campo de inventario, ni un diálogo, ni un sistema de misiones** hasta que la demo esté validada.

## 9. Verificación por fase

```bash
npm run test:engine && npm run studio:test && npm run studio:typecheck && npm run studio:build
```
+ smoke del playtest por fase (el usuario). Server sin cambios (solo hereda el validador del contrato — sus 77 tests siguen).
