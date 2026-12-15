/**
 * BibliotecaUI — Paso 4 (Biblioteca, Fase D) y Paso 5 (Mis Sprites, Fase F)
 * del Sprite Tool. Extraído de spriteToolUI.ts: el render de ambas pestañas
 * vive aquí; el estado del wizard (frames sueltos, animSpecs, acciones de
 * carga al animador) sigue en SpriteToolUI y se inyecta vía `BibliotecaContext`
 * — sin estado duplicado. Ambas vistas son hijas directas del modal (ocultan
 * el wizard completo al entrar).
 */

import { Icon } from '../ui/Icon';
import { showToast } from '../ui/Toast';
import { assetUrl } from '../io/assetApi';
import type { AssetMeta } from '../io/api';
import { visibleFrameKeys } from './frames';
import type { SpriteLibrarySnapshot } from './types';

/** Conexión de la Biblioteca con el wizard/proyecto (inyectado por SpriteToolUI). */
export interface BibliotecaContext {
  /** Snapshot del proyecto (anims + textures) o null si no está conectado. */
  getSnapshot(): SpriteLibrarySnapshot | null;
  /** Entidades del mundo para las filas de reasignación (D4). */
  worldSprites(): Array<{ id: string; label: string }>;
  /** Puente onAssignSprite (→ doc.assignEntityAnim) o null sin wiring. */
  getAssign(): ((spriteId: string, animName: string) => void) | null;
  /** Carga una anim guardada al animador (D5; muta el wizard). */
  onLoadAnim(name: string): void;
  /** Carga un sprite de la cuenta al animador (Fase F). */
  onLoadSprite(asset: AssetMeta): void;
  /** Lista los sprites de la cuenta o null sin conexión. */
  getListSprites(): (() => Promise<AssetMeta[]>) | null;
  /** Elimina un sprite de la cuenta (DELETE /api/assets/:id). */
  getDeleteSprite(): ((id: string) => Promise<void>) | null;
  /** Elimina una anim del proyecto (Fase G) o null sin wiring. */
  getDeleteAnim(): ((name: string) => Promise<void> | void) | null;
}

export class BibliotecaUI {
  readonly step4: HTMLDivElement;
  readonly step5: HTMLDivElement;
  private libraryGrid: HTMLDivElement;
  private mySpritesGrid: HTMLDivElement;

  constructor(private readonly ctx: BibliotecaContext) {
    // ── Paso 4: Biblioteca (Fase D) ── sprites + animaciones guardadas.
    // Solo lectura + 2 acciones (reasignar, cargar al animador); sin corte,
    // sin animación, sin preview: en este tab solo se ve el contenido guardado.
    this.step4 = document.createElement('div');
    this.step4.className = 'sprite-tool__step';
    this.step4.hidden = true;

    this.libraryGrid = document.createElement('div');
    this.libraryGrid.className = 'sprite-tool__library';
    // Header con botón Refrescar: repinta la Biblioteca sin cambiar de tab
    // (útil tras guardar animaciones en el Paso 3 y volver a mirarlas).
    const libHeader = document.createElement('div');
    libHeader.className = 'sprite-tool__library-header';
    const libTitle = document.createElement('span');
    libTitle.className = 'sprite-tool__library-name';
    libTitle.textContent = 'Animaciones del proyecto';
    const refreshBtn = document.createElement('button');
    refreshBtn.className = 'btn btn--ghost btn--sm sprite-tool__refresh';
    refreshBtn.title = 'Refrescar la Biblioteca';
    refreshBtn.appendChild(Icon('refresh-cw', 14));
    refreshBtn.addEventListener('click', () => this.renderLibrary());
    libHeader.append(libTitle, refreshBtn);
    this.step4.append(libHeader, this.libraryGrid);

    // ── Paso 5: Mis Sprites (Fase F) ── sprites físicos subidos a la cuenta
    // (GET /api/assets?tipo=sprite): solo lectura + 2 acciones (cargar al
    // animador, eliminar).
    this.step5 = document.createElement('div');
    this.step5.className = 'sprite-tool__step';
    this.step5.hidden = true;

    this.mySpritesGrid = document.createElement('div');
    this.mySpritesGrid.className = 'sprite-tool__library';
    this.step5.appendChild(this.mySpritesGrid);
  }

  /** Pinta el Paso 4 (Biblioteca, Fase D): animaciones guardadas del proyecto
   *  como cards con thumbs + reasignar a entidad + cargar al animador. */
  renderLibrary(): void {
    this.libraryGrid.textContent = '';
    const snapshot = this.ctx.getSnapshot();
    if (!snapshot) {
      this.libraryGrid.appendChild(this.libraryMessage('La Biblioteca no está conectada al proyecto.'));
      return;
    }
    const animNames = Object.keys(snapshot.spriteAnims);
    if (animNames.length === 0) {
      const textures = Object.keys(snapshot.textures);
      this.libraryGrid.appendChild(this.libraryMessage(
        textures.length === 0
          ? 'Aún no hay sprites ni animaciones guardadas en el proyecto.'
          : `Hay ${textures.length} textura(s) guardada(s) pero ninguna animación todavía. Crea una en el Paso 3.`,
      ));
      return;
    }
    for (const name of animNames) {
      this.libraryGrid.appendChild(this.renderLibraryCard(snapshot, name));
    }
  }

  /** Mensaje de estado de la Biblioteca (vacío / sin conexión). */
  private libraryMessage(text: string): HTMLDivElement {
    const msg = document.createElement('div');
    msg.className = 'sprite-tool__cut-status sprite-tool__cut-status--warn';
    msg.textContent = text;
    return msg;
  }

  /** Card de una animación guardada: nombre + meta (nº de frames, fps,
   *  bucle/una vez) y mini-thumbs desde `world.textures`. */
  private renderLibraryCard(snapshot: SpriteLibrarySnapshot, name: string): HTMLDivElement {
    const anim = snapshot.spriteAnims[name];
    if (!anim) return this.libraryMessage('Animación no encontrada');
    const card = document.createElement('div');
    card.className = 'sprite-tool__library-card';

    const head = document.createElement('div');
    head.className = 'sprite-tool__library-head';
    const title = document.createElement('span');
    title.className = 'sprite-tool__library-name';
    title.textContent = name;
    const meta = document.createElement('span');
    meta.className = 'sprite-tool__library-meta';
    meta.textContent = `${anim.frames.length} frame(s) · ${anim.fps ?? 8} fps · ${anim.loop === false ? 'una vez' : 'bucle'}`;
    // Fase G: eliminar la animación del proyecto (y sus sprites del mundo).
    const delBtn = document.createElement('button');
    delBtn.className = 'btn btn--icon sprite-tool__library-delete';
    delBtn.title = 'Eliminar esta animación del proyecto y sus sprites del mundo';
    delBtn.appendChild(Icon('trash', 14));
    delBtn.addEventListener('click', () => {
      const ok = window.confirm(
        `¿Eliminar la animación «${name}» del proyecto? También se eliminarán los sprites del mundo que la usan y sus texturas huérfanas.`,
      );
      if (!ok) return;
      const del = this.ctx.getDeleteAnim();
      if (!del) {
        showToast('La Biblioteca no está conectada al proyecto', 'warning');
        return;
      }
      Promise.resolve(del(name))
        .then(() => this.renderLibrary())
        .catch(() => this.renderLibrary());
    });
    head.append(title, meta, delBtn);
    card.appendChild(head);

    const thumbs = document.createElement('div');
    thumbs.className = 'sprite-tool__library-thumbs';
    for (const frameKey of visibleFrameKeys(snapshot.textures, anim.frames)) {
      const src = snapshot.textures[frameKey];
      if (typeof src !== 'string') continue; // color puro, sin thumb
      const thumb = document.createElement('img');
      thumb.className = 'sprite-tool__library-thumb';
      thumb.src = src;
      thumb.alt = frameKey;
      thumb.draggable = false;
      thumbs.appendChild(thumb);
    }
    if (thumbs.children.length === 0) {
      const none = document.createElement('span');
      none.className = 'sprite-tool__library-meta';
      none.textContent = 'Sin frames visibles';
      thumbs.appendChild(none);
    }
    card.appendChild(thumbs);
    // D4: reasignar esta anim guardada a un sprite del mundo (reutiliza el
    // puente onAssignSprite del Paso 3 y la misma fuente de datos del select).
    card.appendChild(this.renderLibraryAssignRow(name));
    return card;
  }

  /** Fila de acción de la Biblioteca (D4+D5): select de ENTIDADES del mundo +
   *  botón «Asignar a entidad» (D4) y botón «Cargar al animador» (D5). La
   *  parte de asignación depende de entidades en el mundo; «Cargar al
   *  animador» siempre está. */
  private renderLibraryAssignRow(animName: string): HTMLDivElement {
    const row = document.createElement('div');
    row.className = 'sprite-tool__library-actions';
    if (this.ctx.worldSprites().length === 0) {
      const hint = document.createElement('span');
      hint.className = 'sprite-tool__library-meta';
      hint.textContent = 'No hay entidades en el mundo. Colócalas con la herramienta Entidades.';
      row.appendChild(hint);
    } else {
      const select = document.createElement('select');
      select.className = 'sprite-tool__input sprite-tool__select';
      select.title = 'Entidad del mundo que mostrará esta animación';
      const placeholder = document.createElement('option');
      placeholder.value = '';
      placeholder.textContent = 'Elegir entidad…';
      select.appendChild(placeholder);
      for (const it of this.ctx.worldSprites()) {
        const opt = document.createElement('option');
        opt.value = it.id;
        opt.textContent = it.label;
        select.appendChild(opt);
      }
      // Con muchas entidades visibles el select nativo se vuelve listbox con
      // scroll (size > 1 muestra la barra; 8 filas es una altura cómoda).
      if (select.options.length > 8) select.size = 8;
      const btn = document.createElement('button');
      btn.className = 'btn btn--secondary btn--sm';
      btn.textContent = 'Asignar a entidad';
      btn.addEventListener('click', () => {
        const sid = select.value;
        if (!sid) {
          showToast('Elige una entidad primero', 'warning');
          return;
        }
        const assign = this.ctx.getAssign();
        if (!assign) {
          showToast('La Biblioteca no está conectada al proyecto', 'warning');
          return;
        }
        assign(sid, animName);
      });
      row.append(select, btn);
    }
    const loadBtn = document.createElement('button');
    loadBtn.className = 'btn btn--secondary btn--sm';
    loadBtn.textContent = 'Cargar al animador';
    loadBtn.title = 'Reconstruye los frames desde las texturas guardadas y salta al Paso 3 para duplicarla/editarla';
    loadBtn.addEventListener('click', () => {
      this.ctx.onLoadAnim(animName);
    });
    row.appendChild(loadBtn);
    return row;
  }

  /** Pinta el Paso 5 (Mis Sprites, Fase F): sprites físicos subidos a la cuenta
   *  (GET /api/assets?tipo=sprite) como cards con thumb + nombre + acciones
   *  (cargar al animador, eliminar). Solo lectura; sin corte ni animación. */
  async renderMySprites(): Promise<void> {
    this.mySpritesGrid.textContent = '';
    const list = this.ctx.getListSprites();
    if (!list) {
      this.mySpritesGrid.appendChild(this.libraryMessage('Mis Sprites no está conectado a la API.'));
      return;
    }
    let assets: AssetMeta[];
    try {
      assets = await list();
    } catch (err) {
      console.error('Error listando mis sprites:', err);
      this.mySpritesGrid.appendChild(this.libraryMessage('No se pudieron cargar tus sprites. Revisa la conexión o vuelve a abrir el modal.'));
      return;
    }
    if (assets.length === 0) {
      this.mySpritesGrid.appendChild(this.libraryMessage(
        'Aún no has subido sprites a tu cuenta. Cuando guardes frames en el Paso 3, aparecerán aquí.',
      ));
      return;
    }
    for (const asset of assets) {
      this.mySpritesGrid.appendChild(this.renderMySpriteCard(asset));
    }
  }

  /** Card de un sprite de la cuenta: thumb (URL pública del blob) + nombre +
   *  acciones «Cargar al animador» (Fase F) y «Eliminar» (este borra de la
   *  cuenta, no del proyecto). */
  private renderMySpriteCard(asset: AssetMeta): HTMLDivElement {
    const card = document.createElement('div');
    card.className = 'sprite-tool__library-card';

    const head = document.createElement('div');
    head.className = 'sprite-tool__library-head';
    const title = document.createElement('span');
    title.className = 'sprite-tool__library-name';
    title.textContent = asset.nombre;
    title.title = asset.nombre;
    head.appendChild(title);
    card.appendChild(head);

    const thumbs = document.createElement('div');
    thumbs.className = 'sprite-tool__library-thumbs';
    const thumb = document.createElement('img');
    thumb.className = 'sprite-tool__library-thumb';
    thumb.src = assetUrl(asset.id);
    thumb.alt = asset.nombre;
    thumb.draggable = false;
    thumbs.appendChild(thumb);
    card.appendChild(thumbs);

    const row = document.createElement('div');
    row.className = 'sprite-tool__library-actions';
    const loadBtn = document.createElement('button');
    loadBtn.className = 'btn btn--secondary btn--sm';
    loadBtn.textContent = 'Cargar al animador';
    loadBtn.title = 'Reconstruye el frame desde el sprite de la cuenta y salta al Paso 3';
    loadBtn.addEventListener('click', () => {
      this.ctx.onLoadSprite(asset);
    });
    const delBtn = document.createElement('button');
    delBtn.className = 'btn btn--danger btn--sm';
    delBtn.textContent = 'Eliminar';
    delBtn.title = 'Borra el sprite de tu cuenta (los proyectos que lo usen perderán la textura)';
    delBtn.addEventListener('click', () => {
      void this.deleteMySprite(asset);
    });
    row.append(loadBtn, delBtn);
    card.appendChild(row);
    return card;
  }

  /** Elimina un sprite de la cuenta (DELETE /api/assets/:id) con confirmación
   *  del usuario y refresca la lista. Los proyectos que ya lo usen pierden la
   *  textura (la URL del blob deja de servirse) — se avisa en el confirm. */
  private async deleteMySprite(asset: AssetMeta): Promise<void> {
    const del = this.ctx.getDeleteSprite();
    if (!del) {
      showToast('Mis Sprites no está conectado a la API', 'warning');
      return;
    }
    const ok = window.confirm(
      `¿Eliminar «${asset.nombre}» de tu cuenta?\nLos proyectos que lo usen perderán esta textura.`,
    );
    if (!ok) return;
    try {
      await del(asset.id);
      showToast(`Sprite «${asset.nombre}» eliminado de la cuenta`, 'success');
      void this.renderMySprites();
    } catch (err) {
      console.error('Error eliminando sprite:', err);
      showToast(`No se pudo eliminar «${asset.nombre}»`, 'error');
    }
  }
}
