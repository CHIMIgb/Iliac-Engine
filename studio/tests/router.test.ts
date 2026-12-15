/**
 * Tests del router hash (lógica pura con window simulado, mismo patrón que
 * api.test.ts: vi.stubGlobal). Cubre: ruta inicial con y sin hash, navegación,
 * fallback ante hash desconocido y re-ejecución del handler de la ruta activa.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

type Listener = () => void;

/** window falso: hash mutable, addEventListener y replace (history.replaceState). */
function fakeWindow(initialHash = '') {
  const listeners: Listener[] = [];
  const fire = () => listeners.forEach((cb) => cb());
  const location: { hash: string; replace: (url: string) => void } = {
    hash: initialHash,
    replace(url: string) {
      location.hash = url;
      fire();
    },
  };
  const win = {
    location,
    addEventListener: (_tipo: string, cb: Listener) => listeners.push(cb),
  };
  return { win, fire, location };
}

const EDITOR = '#/editor';

beforeEach(() => {
  vi.resetModules();
  vi.unstubAllGlobals();
});

describe('router', () => {
  it('sin hash: ejecuta el handler del fallback y NO reescribe la URL', async () => {
    const { win } = fakeWindow('');
    vi.stubGlobal('window', win);
    const { initRouter } = await import('../src/router');
    const editor = vi.fn();
    initRouter({ [EDITOR]: editor }, EDITOR);
    expect(editor).toHaveBeenCalledTimes(1);
    expect(win.location.hash).toBe('');
  });

  it('con hash de ruta conocida: ejecuta su handler', async () => {
    const { win } = fakeWindow(EDITOR);
    vi.stubGlobal('window', win);
    const { initRouter } = await import('../src/router');
    const editor = vi.fn();
    initRouter({ [EDITOR]: editor }, EDITOR);
    expect(editor).toHaveBeenCalledTimes(1);
  });

  it('navigate cambia el hash; el hashchange dispara el handler de la ruta', async () => {
    const { win, fire } = fakeWindow('');
    vi.stubGlobal('window', win);
    const { initRouter, navigate } = await import('../src/router');
    const galeria = vi.fn();
    initRouter({ [EDITOR]: vi.fn(), '#/galeria': galeria }, EDITOR);
    navigate('#/galeria');
    expect(win.location.hash).toBe('#/galeria');
    // El navegador dispara hashchange al asignar el hash; el fake lo simula aquí.
    fire();
    expect(galeria).toHaveBeenCalledTimes(1);
  });

  it('hash desconocido: redirige al fallback sin historial y ejecuta su handler', async () => {
    const { win } = fakeWindow('#/inexistente');
    vi.stubGlobal('window', win);
    const { initRouter } = await import('../src/router');
    const editor = vi.fn();
    initRouter({ [EDITOR]: editor }, EDITOR);
    // resolve() llamó a location.replace dentro del init: hash normalizado
    // al fallback (sin entrada de historial) y su handler ya ejecutado.
    expect(win.location.hash).toBe(EDITOR);
    expect(editor).toHaveBeenCalledTimes(1);
  });

  it('navigate a la ruta activa re-ejecuta su handler sin cambiar la URL', async () => {
    const { win } = fakeWindow(EDITOR);
    vi.stubGlobal('window', win);
    const { initRouter, navigate } = await import('../src/router');
    const editor = vi.fn();
    initRouter({ [EDITOR]: editor }, EDITOR);
    navigate(EDITOR);
    expect(editor).toHaveBeenCalledTimes(2);
    expect(win.location.hash).toBe(EDITOR);
  });

  it('currentRoute devuelve el hash o el fallback si no hay hash', async () => {
    const { win } = fakeWindow('');
    vi.stubGlobal('window', win);
    const { initRouter, currentRoute } = await import('../src/router');
    initRouter({ [EDITOR]: vi.fn() }, EDITOR);
    expect(currentRoute()).toBe(EDITOR);
    win.location.hash = '#/otra';
    expect(currentRoute()).toBe('#/otra');
  });
});
