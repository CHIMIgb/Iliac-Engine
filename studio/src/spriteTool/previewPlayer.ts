/**
 * PreviewPlayer — reproductor ▶/⏸/⏭ del preview del Paso 3 del Sprite Tool.
 * Extraído de spriteToolUI.ts: todo el estado de reproducción (rAF, tiempo
 * acumulado, fps con clamp y loop) vive aquí; SpriteToolUI solo provee los
 * frames de la anim activa vía `PreviewSource` (sin duplicar estado).
 */

import { clampFps } from './animator';

/** Fuente de datos del preview: los frames de la anim activa del wizard. */
export interface PreviewSource {
  /** DataURLs de los frames de la anim activa (vacío = sin anim). */
  frames(): string[];
  fps(): number;
  loop(): boolean;
}

export class PreviewPlayer {
  private running = false;
  private elapsed = 0;
  private rafId = 0;
  private lastTs = 0;

  constructor(
    private readonly img: HTMLImageElement,
    private readonly playBtn: HTMLButtonElement,
    private readonly source: PreviewSource,
  ) {}

  /** Pinta el frame actual en el <img>; sin frame → imagen oculta. */
  update(): void {
    const url = this.source.frames()[this.frameIndex()] ?? '';
    if (url) {
      this.img.src = url;
      this.img.hidden = false;
    } else {
      this.img.hidden = true;
    }
  }

  toggle(): void {
    if (this.running) this.stop();
    else this.start();
  }

  start(): void {
    if (this.source.frames().length === 0) return;
    this.running = true;
    this.playBtn.textContent = '⏸';
    this.elapsed = 0;
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  stop(): void {
    this.running = false;
    this.playBtn.textContent = '▶';
    cancelAnimationFrame(this.rafId);
  }

  /** Pone el índice de frame a 0 sin repintar (lo hará el siguiente update). */
  reset(): void {
    this.elapsed = 0;
  }

  private frameIndex(): number {
    const frames = this.source.frames();
    if (frames.length === 0) return 0;
    const raw = Math.floor(this.elapsed * (this.source.fps() || 0.0001));
    return this.source.loop() ? raw % frames.length : Math.min(frames.length - 1, raw);
  }

  private tick = (ts: number): void => {
    if (!this.running) return;
    this.elapsed += Math.min(0.1, Math.max(0, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this.update();
    this.rafId = requestAnimationFrame(this.tick);
  };

  /** Avanza un frame manualmente (detiene la reproducción en curso). */
  step(): void {
    const frames = this.source.frames();
    if (frames.length === 0) return;
    this.stop();
    const cur = this.frameIndex();
    const next = this.source.loop()
      ? (cur + 1) % frames.length
      : Math.min(frames.length - 1, cur + 1);
    this.elapsed = next / clampFps(this.source.fps());
    this.update();
  }
}
