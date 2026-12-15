/**
 * Router hash mínimo del Studio (sin dependencias).
 *
 * Hoy el Studio solo tiene una vista (el editor). El router existe para que
 * las vistas futuras (galería, ajustes…) se enganchen sin rehacer nada:
 * cada una se registra en `initRouter` con su handler y se navega con
 * `navigate('#/ruta')`. Una URL con hash desconocido se redirige al fallback
 * sin dejar entrada de historial; sin hash no se reescribe la URL (el editor
 * arranca igual).
 */

export type RouteHandler = () => void;
export type Routes = Record<string, RouteHandler>;

let routes: Routes = {};
let fallbackRoute = '#/editor';

/** Registra las rutas y resuelve la URL actual. Llamar una vez en el arranque. */
export function initRouter(newRoutes: Routes, fallback = '#/editor'): void {
  routes = newRoutes;
  fallbackRoute = fallback;
  window.addEventListener('hashchange', resolve);
  resolve();
}

/** Ruta activa: el hash actual o el fallback si la URL no tiene hash. */
export function currentRoute(): string {
  return window.location.hash || fallbackRoute;
}

/** Navega a una ruta registrada (o re-ejecuta su handler si ya está activa). */
export function navigate(hash: string): void {
  if (currentRoute() === hash) {
    resolve();
    return;
  }
  window.location.hash = hash;
}

/** Ejecuta el handler de la ruta activa; hash desconocido → fallback. */
export function resolve(): void {
  const hash = window.location.hash || fallbackRoute;
  const handler = routes[hash];
  if (handler) {
    handler();
    return;
  }
  if (hash !== fallbackRoute) {
    // fallbackRoute ya lleva '#': sin prefijo extra (duplicarlo → bucle).
    window.location.replace(fallbackRoute);
    return;
  }
  routes[fallbackRoute]?.();
}
