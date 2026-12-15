/**
 * RayCast Studio — Entry point.
 * Monta el layout, gestiona el EditorState, conecta persistencia
 * y herramientas de edición con el viewport 3D.
 */

import './style.css';
import { AppLayout } from './layout/AppLayout';
import { showToast } from './ui/Toast';
import { Icon } from './ui/Icon';
import { EditorViewport } from './viewport/EditorViewport';
import { EditorState } from './editor/EditorState';
import { ToolManager, type ToolId, type Selection } from './tools/ToolManager';
import { DungeonBrowser } from './ui/DungeonBrowser';
import { SpriteToolUI } from './spriteTool/spriteToolUI';
import { DUNGEONS } from './dungeons/definitions';
import { assemble, mergeDungeon } from './dungeons/assemble';
import { findSpot } from './dungeons/placement';
import { fromProjectJson, validateProjectJson } from './io/Serializer';
import { exportJson, importJson } from './io/FileManager';
import { AuthView } from './ui/AuthView';
import { ProjectPicker } from './ui/ProjectPicker';
import { confirmDialog } from './ui/ConfirmDialog';
import { getSession, setSession, clearSession, isAuthenticated } from './io/session';
import { ApiError, apiLogout } from './io/api';
import { createCloudProject, loadCloudMostRecent, saveCloudProject } from './io/CloudProject';
import { createFromTemplate, isEmptyDoc, loadStartProject } from './io/StartProject';
import { openMyProject } from './io/MyProjects';
import { deleteSpriteAsset, listAudioUrls, listSpriteAssets, uploadAudioFiles, uploadSpriteFrames } from './io/assetApi';
import { initRouter, navigate } from './router';

// ── Layout ─────────────────────────────────────────────────────
const app = document.getElementById('app');
if (!app) throw new Error('#app no encontrado');
const layout = new AppLayout();
layout.mount(app);

// ── Estado editable ────────────────────────────────────────────
// C5d: el documento de partida sale de la API (proyecto del usuario con sesión).
// Sin sesión el editor arranca vacío, sin peticiones. Si con sesión no se puede
// cargar (backend caído, sesión caducada), el editor abre igual vacío con un
// aviso: la UI nunca se queda en blanco.
const start = await loadStartProject();
if (start.warning) showToast(start.warning, 'warning');
const doc: EditorState = start.state;

// ── C5b/C5c: la fuente de verdad es la API (sesión obligatoria) ─
// Con sesión, el proyecto vive en la API. Guardar (proyecto, exportar,
// importar, sprites, audio) exige sesión (decisión C5c): sin ella se avisa y
// se abre el modal de Cuenta; ya no hay guardado local.
let cloudProjectId: string | null = start.projectId;

// C5e: flag de cambios sin guardar — al abrir otro proyecto se avisa antes de
// perder el trabajo. Se marca con cada mutación del documento y se resetea al
// aplicar un documento cargado (applyDoc) o al guardar con éxito (saveCurrent).
let dirty = false;
doc.onChange(() => {
  dirty = true;
});

/** Errores de API: 401 → sesión expirada (logout); resto → toast. */
function handleApiFailure(e: unknown, accion: string): void {
  if (e instanceof ApiError && e.code === 'UNAUTHORIZED') {
    clearSession();
    updateAccountButton();
    showToast('Sesión expirada — inicia sesión de nuevo', 'warning');
    return;
  }
  showToast(
    e instanceof Error ? `No se pudo ${accion}: ${e.message}` : `No se pudo ${accion}`,
    'error',
  );
}

/** Vuelca un documento en el editor (estado + viewport + nombre en la toolbar). */
function applyDoc(state: EditorState): void {
  doc.applyFrom(state);
  viewport.reload(toRawProject(doc));
  nameLabel.textContent = doc.meta.name;
  dirty = false;
}

/**
 * Al iniciar sesión, la nube toma el relevo (C5b): carga el último proyecto de
 * la cuenta; si está vacía, sube lo que el usuario haya dibujado sin sesión o,
 * si el editor sigue vacío, crea el primer proyecto desde su plantilla (C5d).
 * El arranque con sesión ya lo resuelve `loadStartProject`; esto es el cambio en caliente.
 */
async function initCloudProject(): Promise<void> {
  try {
    const recent = await loadCloudMostRecent();
    if (recent) {
      await openProject(recent.projectId);
      return;
    }
    if (isEmptyDoc(doc)) {
      const tpl = await createFromTemplate();
      applyDoc(tpl.state);
      cloudProjectId = tpl.projectId;
      showToast(`Proyecto «${doc.meta.name}» creado en la nube`, 'success');
      return;
    }
    cloudProjectId = await createCloudProject(doc);
    dirty = false;
    showToast('Proyecto creado en la nube', 'success');
  } catch (e) {
    handleApiFailure(e, 'cargar el proyecto');
  }
}

/**
 * Abre en el editor el proyecto indicado (C5e). Reutilizable por el arranque
 * (initCloudProject) y por el selector «Mis proyectos». Si hay cambios sin
 * guardar, pide confirmación antes de descartarlos (decisión C5e: avisar).
 */
async function openProject(id: string): Promise<void> {
  if (!requireSession('abrir otro proyecto')) return;
  if (dirty) {
    const ok = await confirmDialog(
      'El proyecto actual tiene cambios sin guardar. ¿Abrir otro proyecto de todos modos?',
      'Abrir',
    );
    if (!ok) return;
  }
  try {
    const { state, projectId } = await openMyProject(id);
    applyDoc(state);
    cloudProjectId = projectId;
    showToast(`Proyecto «${state.meta.name}» cargado`, 'success');
  } catch (e) {
    handleApiFailure(e, 'abrir el proyecto');
  }
}

/** Crea un proyecto nuevo desde la plantilla y lo abre (botón «Nuevo proyecto»). */
async function createNewProject(): Promise<void> {
  try {
    const tpl = await createFromTemplate();
    applyDoc(tpl.state);
    cloudProjectId = tpl.projectId;
    showToast(`Proyecto «${tpl.state.meta.name}» creado en la nube`, 'success');
  } catch (e) {
    handleApiFailure(e, 'crear el proyecto');
  }
}

/**
 * Guarda el proyecto en la API. La sesión es obligatoria (C5c): sin ella se
 * avisa y se abre el modal de Cuenta, y el guardado se aborta.
 */
/**
 * Persiste el documento en la nube (C5c). Devuelve true solo si realmente se
 * guardó; `silencioso` omite el toast de éxito (lo usa la Sprite Tool, que
 * muestra su propio toast con el resumen de frames/animaciones).
 */
async function saveCurrent(silencioso = false): Promise<boolean> {
  if (!requireSession('guardar el proyecto')) return false;
  try {
    if (!cloudProjectId) cloudProjectId = await createCloudProject(doc);
    else await saveCloudProject(doc, cloudProjectId);
    dirty = false;
    if (!silencioso) showToast('Proyecto guardado en la nube', 'success');
    return true;
  } catch (e) {
    handleApiFailure(e, 'guardar');
    return false;
  }
}

// ── Herramientas (ToolManager) ─────────────────────────────────
function showToolNotice(msg: string, type: 'info' | 'warning' | 'error' | 'success' = 'info'): void {
  showToast(msg, type);
}

function showSelection(sel: Selection[]): void {
  const label =
    sel.length === 0 ? '—' :
    sel.length === 1 ? `${sel[0]!.kind} ${sel[0]!.id}` :
    `${sel.length} objetos`;
  layout.statusBar.setItem('sel', `Selección: ${label}`);
}

const toolManager = new ToolManager(doc, {
  onNotice: showToolNotice,
  onSelectionChange: showSelection,
  onToolChange: (tool) => layout.statusBar.setItem('tool', `Herramienta: ${tool}`),
  onStatus: (text) => layout.statusBar.setItem('terrain', text),
  // C5c: el popover de Audio sube/lista sus audios por la API (guardar exige sesión).
  audioAssets: {
    requireSession: (accion) => requireSession(accion),
    upload: (files) => uploadAudioFiles(files, cloudProjectId),
    listUrls: () => (isAuthenticated() ? listAudioUrls() : Promise.resolve(null)),
  },
});

// ── Viewport 3D ────────────────────────────────────────────────
const viewport = new EditorViewport();
viewport.toolManager = toolManager;
layout.viewport.appendChild(viewport.el);

viewport.init(toRawProject(doc) as never).catch((err) => {
  console.error('Error inicializando el viewport:', err);
  showToast(`Error al iniciar el motor: ${err}`, 'error');
});

// ── Toolbar: herramientas ──────────────────────────────────────
const toolGroup = layout.toolbar.addGroup();
const toolActions: { icon: string; label: string; key: string; id: ToolId }[] = [
  { icon: 'cursor',         label: 'Seleccionar',  key: '1', id: 'select' },
  { icon: 'box',            label: 'Vértices',     key: '2', id: 'vertex' },
  { icon: 'move',           label: 'Mover',        key: '3', id: 'move' },
  { icon: 'layers',         label: 'Paredes',       key: '4', id: 'wall' },
  { icon: 'ruler',          label: 'Alturas',       key: '5', id: 'height' },
  { icon: 'person-standing',label: 'Entidades',    key: '6', id: 'entity' },
  { icon: 'mountain',       label: 'Terreno',     key: '7', id: 'terrain' },
];

let activeToolId: ToolId = 'select';

function setActiveTool(id: ToolId): void {
  activeToolId = id;
  toolManager.setTool(id);
  layout.statusBar.setItem('tool', `Herramienta: ${id}`);
  toolActions.forEach((action, i) => layout.toolbar.setActive(i, action.id === id));
  skyBtn.classList.remove('active'); // elegir una herramienta quita los badges de Cielo/Audio/Sprites
  audioBtn.classList.remove('active');
  spriteBtn.classList.remove('active');
}

toolActions.forEach((action) => {
  const btn = layout.toolbar.addAction({
    icon: action.icon,
    label: action.label,
    shortcut: action.key,
    active: action.id === activeToolId,
    onClick: () => {
      setActiveTool(action.id);
      // El selector de entidades cuelga del icono Entidades (debajo de él).
      if (action.id === 'entity') {
        const r = btn.getBoundingClientRect();
        toolManager.openEntityPicker(r.left, r.bottom);
      }
      // El selector de tamaño cuelga del icono Terreno.
      if (action.id === 'terrain') {
        const r = btn.getBoundingClientRect();
        toolManager.openTerrainSizePicker(r.left, r.bottom);
      }
    },
  });
  toolGroup.appendChild(btn);
});

// ── Toolbar: cielo (horizonte Daggerfall) ──────────────────────
const skyBtn = layout.toolbar.addAction({
  icon: 'cloud', label: 'Cielo', shortcut: '8',
  onClick: () => {
    markSkyActive();
    const r = skyBtn.getBoundingClientRect();
    toolManager.openSkyPicker(r.left, r.bottom);
  },
});
toolGroup.appendChild(skyBtn);

// ── Toolbar: audio (F4.6.a — MVP: bucles de ambiente) ──────────
const audioBtn = layout.toolbar.addAction({
  icon: 'volume-2', label: 'Audio', shortcut: '9',
  onClick: () => {
    markAudioActive();
    const r = audioBtn.getBoundingClientRect();
    toolManager.openAudioPicker(r.left, r.bottom);
  },
});
toolGroup.appendChild(audioBtn);

// ── Toolbar: sprites (F5 — Sprite Tool: slicer + animator) ─────
const spriteTool = new SpriteToolUI();

// Wiring del guardado (F5 Fase B + C5c): sube cada frame a la API de assets
// (sesión obligatoria) y fusiona texturas + animaciones en el documento; las
// texturas apuntan a `/api/assets/<id>/file` (público, el motor las carga sin
// sesión).
spriteTool.onSaveRequested = async (out, frameDataUrls) => {
  if (!requireSession('guardar los sprites')) return;
  try {
    const results = await uploadSpriteFrames(frameDataUrls, cloudProjectId);
    const uploaded = Object.values(results).filter((r) => r.url);
    const failed = Object.values(results).filter((r) => !r.url);
    if (uploaded.length === 0) {
      showToast('No se pudo subir ningún frame a la API', 'error');
      return;
    }
    const urls: Record<string, string> = {};
    for (const r of uploaded) urls[r.key] = r.url!;
    doc.setWorldTextures(urls);
    doc.setSpriteAnims(out.spriteAnims);
    // ASSET_UPLOAD_PLAN.md: persistir ya el proyecto (con las animaciones) —
    // antes esto solo mutaba el doc en memoria y el toast de "Guardado" era
    // engañoso si el usuario cerraba sin pulsar Ctrl+S.
    const guardado = await saveCurrent(true);
    const reused = uploaded.filter((r) => r.reused).length;
    if (guardado) {
      showToast(
        `Guardado: ${uploaded.length} frames${reused ? ` (${reused} ya existían)` : ''} + ` +
          `${Object.keys(out.spriteAnims).length} animaciones`,
        'success',
      );
    } else {
      const detalle = reused ? ` (${reused} ya existían)` : '';
      showToast(
        `Los frames se subieron (${uploaded.length}${detalle}) pero el proyecto NO se guardó. ` +
          'Pulsa Ctrl+S para persistir las animaciones.',
        'warning',
      );
    }
    if (failed.length > 0) {
      showToast(`No se subieron ${failed.length} frames: ${failed[0]!.error}`, 'warning');
    }
  } catch (err) {
    console.error('Error guardando sprites:', err);
    handleApiFailure(err, 'guardar los sprites');
  }
};

// Puente F5→6.4: asignar la animación activa (o de la Biblioteca) a una
// ENTIDAD del mundo. assignEntityAnim hace que la entidad adopte la animación
// por completo: escribe anim, cambia su textura al primer frame y ajusta su
// escala a la altura de su caja de colisión (flujo correcto de la Fase E:
// las animaciones viven sobre entidades colocadas, no sobre sprites sueltos).
spriteTool.onAssignSprite = (spriteId, anim) => {
  if (!spriteId) {
    showToast('Elige una entidad primero', 'warning');
    return;
  }
  if (!doc.world.spriteAnims?.[anim]) {
    showToast(
      `La animación «${anim}» no está guardada en el proyecto. Pulsa Guardar en el Paso 3 antes de asignarla.`,
      'warning',
    );
    return;
  }
  if (!doc.assignEntityAnim(spriteId, anim)) {
    showToast('Entidad o animación no encontrada', 'error');
    return;
  }
  const sp = doc.world.sprites.find((s) => s.id === spriteId);
  showToast(`Entidad ${sp?.entityName ?? spriteId} → anim «${anim}»`, 'success');
};

const spriteBtn = layout.toolbar.addAction({
  icon: 'images', label: 'Sprites' /*, shortcut: '0' */,
  onClick: () => {
    markSpritesActive();
    // El select de asignación de la Biblioteca lista las ENTIDADES del mundo
    // (sprites con datos de entidad del catálogo), etiquetadas por su nombre
    // legible, y solo las VISIBLES en el viewport actual (frustum de cámara).
    // Los sprites decorativos sin entidad no se asignan animación.
    const entities = doc.world.sprites.filter((s) => s.entityType);
    const visible = viewport.spriteIdsInView(entities);
    spriteTool.setWorldSprites(
      entities
        .filter((s) => visible.has(s.id))
        .map((s) => ({ id: s.id, label: `${s.entityName ?? s.id} (${s.id})` })),
    );
    spriteTool.onProjectSnapshot = () => doc.getSpriteLibrarySnapshot();
    // Fase F (tab «Mis Sprites»): los sprites físicos de la cuenta. Ambos
    // callbacks necesitan sesión (la API de assets es privada) — si no hay
    // sesión, listSpriteAssets lanza y la tab muestra su mensaje de error.
    spriteTool.onListMySprites = () => listSpriteAssets();
    spriteTool.onDeleteSprite = (id) => deleteSpriteAsset(id);
    // Fase G (botón Eliminar de la Biblioteca): borra la anim del proyecto y
    // sus sprites del mundo, y persiste. El doc ya notifica al viewport con
    // su propio onChange; aquí solo se confirma el guardado en la nube.
    spriteTool.onDeleteAnim = async (name) => {
      if (!requireSession('eliminar la animación')) return;
      const res = doc.removeSpriteAnim(name);
      if (!res.ok) {
        showToast('La animación no existe en el proyecto', 'error');
        return;
      }
      const saved = await saveCurrent(true);
      const extra = res.removedSprites
        ? ` + ${res.removedSprites} sprite(s) del mundo`
        : '';
      showToast(
        saved
          ? `Eliminada «${name}»${extra}`
          : `«${name}» eliminada en memoria pero el proyecto NO se guardó. Ctrl+S para persistir`,
        saved ? 'success' : 'warning',
      );
    };
    spriteTool.open();
  },
});
toolGroup.appendChild(spriteBtn);

/** Cielo, Audio y Sprites se quitan mutuamente el badge azul al seleccionarse. */
function markSkyActive(): void {
  toolActions.forEach((_, i) => layout.toolbar.setActive(i, false));
  audioBtn.classList.remove('active');
  spriteBtn.classList.remove('active');
  skyBtn.classList.add('active');
}

/** El Audio luce el mismo badge que las herramientas al seleccionarlo. */
function markAudioActive(): void {
  toolActions.forEach((_, i) => layout.toolbar.setActive(i, false));
  skyBtn.classList.remove('active');
  spriteBtn.classList.remove('active');
  audioBtn.classList.add('active');
}

/** El Sprite Tool luce el mismo badge que Cielo/Audio al abrir el modal. */
function markSpritesActive(): void {
  toolActions.forEach((_, i) => layout.toolbar.setActive(i, false));
  skyBtn.classList.remove('active');
  audioBtn.classList.remove('active');
  spriteBtn.classList.add('active');
}

// ── Toolbar: mazmorras (junto a Entidades) ─────────────────────
const dungeonGroup = layout.toolbar.addGroup();
const dungeonBrowser = new DungeonBrowser();
dungeonGroup.appendChild(layout.toolbar.addAction({
  icon: 'map', label: 'Mazmorras',
  onClick: () => dungeonBrowser.open(DUNGEONS, (def) => {
    const dun = assemble(def);
    const spot = findSpot(doc, dun);
    if (!spot) {
      showToast('No hay espacio libre en la cuadrícula para la mazmorra', 'warning');
      return;
    }
    mergeDungeon(doc, dun, spot.x, spot.y);
    showToast(`${def.name} añadida en (${spot.x}, ${spot.y})`, 'success');
  }),
}));

layout.toolbar.addSeparator();

// ── Toolbar: archivo ───────────────────────────────────────────
const fileGroup = layout.toolbar.addGroup();

// C5e: selector «Mis proyectos» (abrir/nuevo/borrar los del usuario con sesión).
const projectPicker = new ProjectPicker();

/** Abre el selector de proyectos; sin sesión pide iniciar sesión (criterio C5e). */
function openPicker(): void {
  if (!requireSession('ver tus proyectos')) return;
  void projectPicker.open({
    onOpen: (id) => void openProject(id),
    onNew: () => void createNewProject(),
  });
}

fileGroup.appendChild(layout.toolbar.addAction({
  icon: 'folder-open', label: 'Mis proyectos', shortcut: 'Ctrl+Shift+O',
  onClick: () => openPicker(),
}));

fileGroup.appendChild(layout.toolbar.addAction({
  icon: 'save', label: 'Guardar', shortcut: 'Ctrl+S',
  onClick: () => void saveCurrent(),
}));

fileGroup.appendChild(layout.toolbar.addAction({
  icon: 'download', label: 'Exportar JSON', shortcut: 'Ctrl+Shift+S',
  onClick: () => void exportCurrent(),
}));

/** Exporta el proyecto a un `.json` (requiere sesión, como todo guardado). */
async function exportCurrent(): Promise<void> {
  if (!requireSession('exportar el proyecto')) return;
  exportJson(doc);
  showToast('Proyecto exportado', 'success');
}

/** Importa un project.json y lo persiste en la nube (requiere sesión). */
async function importCurrent(): Promise<void> {
  if (!requireSession('importar un proyecto')) return;
  const result = await importJson();
  if (!result.ok) {
    showToast(result.error, 'error');
    return;
  }
  applyDoc(result.state);
  await saveCurrent();
}

fileGroup.appendChild(layout.toolbar.addAction({
  icon: 'upload', label: 'Importar', shortcut: 'Ctrl+O',
  onClick: () => void importCurrent(),
}));

// ── Toolbar: cuenta (C5a) ──────────────────────────────────────
// La autenticación vive en la VISTA #/login (gestionada por el router);
// el botón de Cuenta solo navega a ella o cierra la sesión.

/**
 * Vista de autenticación: cubre el editor (que queda montado detrás) y al
 * autenticarse vuelve a #/editor con la nube tomando el relevo del proyecto.
 */
const authView = new AuthView((session) => {
  setSession(session);
  cloudProjectId = null;
  updateAccountButton();
  showToast(`Sesión iniciada: ${session.user.login}`, 'success');
  navigate('#/editor');
  void initCloudProject();
});
document.body.appendChild(authView.el);

/**
 * Guardar algo en el Studio exige sesión (decisión C5c): sin sesión se avisa y
 * se abre el modal de Cuenta; quien llama aborta la acción y el usuario
 * reintenta ya logueado. true si hay sesión.
 */
function requireSession(accion: string): boolean {
  if (isAuthenticated()) return true;
  showToast(`Inicia sesión para ${accion}`, 'warning');
  navigate('#/login');
  return false;
}

/**
 * Botón de cuenta (texto, extremo derecho junto a Playtest): con sesión cierra
 * la sesión (C5g); sin sesión navega a la vista #/login. Se cuelga del toolbar
 * en el grupo misc (tras Playtest) y su aspecto lo pinta updateAccountButton().
 */
const accountBtn = document.createElement('button');
accountBtn.addEventListener('click', async () => {
  if (isAuthenticated()) {
    // C5g: cerrar sesión en el servidor (revoca el refresh de ESTA sesión y
    // denylista su access). Si la red falla, se cierra en local igual: el
    // usuario no puede quedarse atrapado con la sesión abierta.
    const refresh = getSession()?.refreshToken;
    if (refresh) {
      try {
        await apiLogout(refresh);
      } catch {
        // Sin conexión o sesión ya revocada: la cookie se borra igualmente.
      }
    }
    clearSession();
    cloudProjectId = null;
    updateAccountButton();
    showToast('Sesión cerrada — inicia sesión para guardar', 'info');
    // El logout lleva a la vista de login (el editor queda vivo detrás).
    navigate('#/login');
    return;
  }
  navigate('#/login');
});

/** Refleja el estado de la sesión en el botón de cuenta. */
function updateAccountButton(): void {
  const session = getSession();
  accountBtn.textContent = session ? 'Cerrar sesión' : 'Iniciar sesión';
  accountBtn.className = `btn ${session ? 'btn--danger' : 'btn--secondary'}`;
  accountBtn.title = session
    ? `${session.user.login} — cerrar sesión`
    : 'Iniciar sesión';
}
updateAccountButton();

layout.toolbar.addSeparator();

// ── Toolbar: undo/redo (pendiente) ─────────────────────────────
const editGroup = layout.toolbar.addGroup();
editGroup.appendChild(layout.toolbar.addAction({
  icon: 'undo', label: 'Deshacer', shortcut: 'Ctrl+Z',
  onClick: () => showToast('Deshacer — pendiente F6', 'info'),
}));
editGroup.appendChild(layout.toolbar.addAction({
  icon: 'redo', label: 'Rehacer', shortcut: 'Ctrl+Shift+Z',
  onClick: () => showToast('Rehacer — pendiente F6', 'info'),
}));

layout.toolbar.addSpacer();
const nameLabel = layout.toolbar.addLabel(doc.meta.name);
layout.toolbar.addSpacer();

// ── Toolbar: panel / playtest ──────────────────────────────────
const miscGroup = layout.toolbar.addGroup();

miscGroup.appendChild(layout.toolbar.addAction({
  icon: 'panel-right', label: 'Panel derecho',
  onClick: () => layout.togglePanelRight(),
}));
const playtestBtn = layout.toolbar.addAction({
  icon: 'play', label: 'Playtest', shortcut: 'F5',
  onClick: () => viewport.setMode(viewport.mode === 'game' ? 'orbit' : 'game'),
});
miscGroup.appendChild(playtestBtn);
// Botón de cuenta (texto): extremo derecho, junto a Playtest.
miscGroup.appendChild(accountBtn);

// ── Status bar ─────────────────────────────────────────────────
layout.statusBar.setItem('mode', 'Modo: Editor');
layout.statusBar.addSeparator();
layout.statusBar.setItem('coords', 'X: 0  Y: 0  Z: 0');
layout.statusBar.addSeparator();
layout.statusBar.setItem('sector', 'Sector: —');
layout.statusBar.addSeparator();
layout.statusBar.setItem('tool', `Herramienta: ${activeToolId}`);
layout.statusBar.addSeparator();
layout.statusBar.setItem('sel', 'Selección: —');
  layout.statusBar.setItem('terrain', 'Terreno: —');

// ── Coordenadas + modo en tiempo real ──────────────────────────
viewport.onCoordsChange = (x, y, z) => {
  layout.statusBar.setItem('coords', `X: ${x.toFixed(1)}  Y: ${y.toFixed(1)}  Z: ${z.toFixed(1)}`);
};
// Fallo al recrear el motor (cambio real de `render`): avisar sin dejar la UI muda.
viewport.onError = (msg) => showToast(`No se pudo recargar el motor: ${msg}`, 'error');
viewport.onModeChange = (mode) => {
  layout.statusBar.setItem('mode', `Modo: ${mode === 'game' ? 'Juego' : 'Editor'}`);
  // El botón de Playtest se convierte en Stop mientras el juego corre.
  playtestBtn.replaceChildren(Icon(mode === 'game' ? 'square' : 'play', 16));
  playtestBtn.title = (mode === 'game' ? 'Detener playtest' : 'Playtest') + ' (F5)';
  showToast(
    mode === 'game'
      ? 'Modo juego — WASD + ratón. Tab para volver.'
      : 'Modo editor — clic izq edita (y orbita en vacío), clic der orbita, medio pan, WASD+QE pan, rueda zoom. Playtest (F5) para jugar.',
    'info', 2500,
  );
};

// ── Atajos globales ────────────────────────────────────────────
document.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
  // La vista de login tapa al editor: sus atajos no deben dispararse detrás.
  if (authView.isVisible()) return;
  const key = e.key.toUpperCase();

  // F5 → playtest (evita el recarga del navegador)
  if (key === 'F5' && !e.ctrlKey && !e.metaKey) {
    e.preventDefault();
    viewport.setMode(viewport.mode === 'game' ? 'orbit' : 'game');
    return;
  }

  // Teclas de herramienta (sin ctrl/meta) — números 1..7
  const toolMap: Record<string, ToolId> = {
    '1': 'select', '2': 'vertex', '3': 'move',
    '4': 'wall', '5': 'height', '6': 'entity',
    '7': 'terrain',
  };
  if (toolMap[key] && !e.ctrlKey && !e.metaKey) {
    e.preventDefault();
    setActiveTool(toolMap[key]);
    return;
  }

  // Tecla 8: popover del cielo (no es herramienta de canvas, pero luce su badge)
  if (key === '8' && !e.ctrlKey && !e.metaKey) {
    e.preventDefault();
    markSkyActive();
    toolManager.openSkyPicker();
    return;
  }

  // Tecla 9: popover de audio (ambiente MVP; música/NPC/acciones, próximas fases)
  if (key === '9' && !e.ctrlKey && !e.metaKey) {
    e.preventDefault();
    markAudioActive();
    toolManager.openAudioPicker();
    return;
  }

  // Ctrl+Shift+S → exportar
  if ((e.ctrlKey || e.metaKey) && key === 'S' && e.shiftKey) {
    e.preventDefault();
    void exportCurrent();
    return;
  }
  // Ctrl+S → guardar
  if ((e.ctrlKey || e.metaKey) && key === 'S') {
    e.preventDefault();
    void saveCurrent();
    return;
  }
  // Ctrl+Shift+O → Mis proyectos (C5e: elegir otro proyecto de la cuenta)
  if ((e.ctrlKey || e.metaKey) && key === 'O' && e.shiftKey) {
    e.preventDefault();
    openPicker();
    return;
  }
  // Ctrl+O → importar
  if ((e.ctrlKey || e.metaKey) && key === 'O' && !e.shiftKey) {
    e.preventDefault();
    void importCurrent();
    return;
  }

  // Delete → eliminar selección
  if (key === 'DELETE' || e.key === 'Backspace') {
    if (toolManager.onDelete()) {
      showToast('Eliminado', 'info');
    }
  }
});

// ── Edición en vivo: onChange → reload con THROTTLE ─────────────
// (No debounce puro: el pincel muta el estado cada frame mientras se mantiene
// el clic; un trailing-debounce se re-programa sin descanso y el viewport no
// se entera hasta soltar. El throttle garantiza ~1 reload cada RELOAD_MS.)
// En mundos muy grandes (mapa por defecto de 500 m: 62.500 sectores) cada
// reload copia/valida/reconstruye todo el JSON, así que se espacia más para
// mantener el pincel usable.
function reloadMs(): number {
  return doc.world.sectors.length > 40000 ? 250 : 120;
}
let reloadPending = false;
function scheduleReload(): void {
  if (reloadPending) return;
  reloadPending = true;
  setTimeout(() => {
    reloadPending = false;
    const raw = toRawProject(doc);
    const errors = validateProjectJson(raw);
    if (errors.length > 0) {
      showToast(`Error de validación: ${errors[0]}`, 'warning');
      return;
    }
    viewport.reload(raw);
  }, reloadMs());
}
doc.onChange(scheduleReload);

// ── Helpers ────────────────────────────────────────────────────
function toRawProject(d: EditorState): Record<string, unknown> {
  return JSON.parse(JSON.stringify(d)) as Record<string, unknown>;
}

// ── Router hash ────────────────────────────────────────────────
// Vistas: #/editor (única hoy, ya montada arriba) y #/login (auth C5a,
// cubre al editor sin desmontarlo). Un hash desconocido → fallback #/editor;
// las vistas futuras (galería, ajustes…) registran su handler aquí.
initRouter({
  '#/editor': () => authView.hide(),
  '#/login': () => {
    if (isAuthenticated()) {
      navigate('#/editor');
      return;
    }
    authView.show();
  },
});