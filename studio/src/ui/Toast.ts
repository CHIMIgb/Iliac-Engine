/**
 * Toast — notificaciones efímeras.
 * Tipos: success (3s), warning (5s), error (manual), info (3s).
 * "Calm Dark": fondo elevado + hairline; el color viene del icono lucide,
 * no del fondo (los semáforos no pintan superficies enteras).
 */

import { Icon } from './Icon';

export type ToastType = 'success' | 'warning' | 'error' | 'info';

/** Icono lucide por tipo de toast. */
const TOAST_ICONS: Record<ToastType, string> = {
  success: 'check-circle',
  warning: 'alert-triangle',
  error: 'x-circle',
  info: 'info',
};

let container: HTMLDivElement | null = null;

function ensureContainer(): HTMLDivElement {
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  return container;
}

export function showToast(message: string, type: ToastType = 'info', duration?: number): void {
  const el = document.createElement('div');
  el.className = `toast toast--${type}`;
  el.appendChild(Icon(TOAST_ICONS[type], 14));
  const text = document.createElement('span');
  text.textContent = message;
  el.appendChild(text);

  ensureContainer().appendChild(el);

  const timeout = duration ?? (type === 'error' ? 8000 : type === 'warning' ? 5000 : 3000);

  setTimeout(() => {
    el.classList.add('toast--exit');
    el.addEventListener('animationend', () => el.remove());
  }, timeout);
}
