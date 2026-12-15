/**
 * ui/AuthView.ts — Vista #/login: Iniciar sesión / Registrarse (C5a).
 *
 * Rediseño split-screen (2026-12-14): panel de marca a la izquierda
 * (glow radial del acento, logo, features del producto) y formulario a la
 * derecha sobre el canvas — la card flotante desaparece. Misma lógica de
 * formularios: validadores puros, apiLogin/apiRegister, errores del contrato
 * con `message` amigable, toggle de visibilidad y estado de carga.
 *
 * Router hash (ver main.ts): "Volver al editor" y Esc navegan a #/editor;
 * el editor queda montado y vivo detrás con su documento intacto.
 */
import { apiLogin, apiRegister, ApiError } from '../io/api';
import type { AuthSession } from '../io/session';
import { navigate } from '../router';
import { Icon } from './Icon';

export interface LoginInput {
  login: string;
  password: string;
}

export interface RegisterInput {
  nombre: string;
  apellido: string;
  login: string;
  email: string;
  password: string;
}

/** Validadores puros: mensaje de error, o null si el formulario es válido. */
export function validateLogin({ login, password }: LoginInput): string | null {
  if (!login || !password) return 'Usuario y contraseña son obligatorios';
  return null;
}

export function validateRegister({ nombre, apellido, login, password }: RegisterInput): string | null {
  if (!nombre || !apellido || !login) return 'Nombre, apellido y usuario son obligatorios';
  if (password.length < 8) return 'La contraseña debe tener al menos 8 caracteres';
  return null;
}

/** Features del producto para el panel de marca (copy de UI, no datos de juego). */
const FEATURES: Array<{ icon: string; text: string }> = [
  { icon: 'box', text: 'Editor 3D sectorial con reload en vivo' },
  { icon: 'images', text: 'Sprite Tool: corta, anima y asigna a entidades' },
  { icon: 'cloud', text: 'Tus proyectos y assets, guardados en la nube' },
];

export class AuthView {
  readonly el: HTMLDivElement;
  private tabLogin: HTMLButtonElement;
  private tabRegister: HTMLButtonElement;
  private formLogin: HTMLFormElement;
  private formRegister: HTMLFormElement;
  private errorBox: HTMLDivElement;
  private submitLogin: HTMLButtonElement;
  private submitRegister: HTMLButtonElement;
  private readonly onAuthed: (session: AuthSession) => void;
  private busy = false;

  /** Document-level: Esc vuelve al editor mientras la vista está visible. */
  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') navigate('#/editor');
  };

  constructor(onAuthed: (session: AuthSession) => void) {
    this.onAuthed = onAuthed;

    this.el = document.createElement('div');
    this.el.className = 'auth-view';
    this.el.hidden = true;

    // ── Panel de marca (izquierda): identidad + features ──
    const side = document.createElement('div');
    side.className = 'auth-side';

    const logo = Icon('compass', 40);
    logo.classList.add('auth-side__logo');
    const name = document.createElement('h1');
    name.className = 'auth-side__name';
    name.textContent = 'Iliac Engine';
    const sub = document.createElement('span');
    sub.className = 'auth-side__sub';
    sub.textContent = 'RayCast Studio';
    const tagline = document.createElement('span');
    tagline.className = 'auth-side__tagline';
    tagline.textContent = 'Crea juegos RPG 3D retro en tu navegador';

    const features = document.createElement('ul');
    features.className = 'auth-side__features';
    for (const f of FEATURES) {
      const li = document.createElement('li');
      li.className = 'auth-side__feature';
      li.appendChild(Icon(f.icon, 16));
      const span = document.createElement('span');
      span.textContent = f.text;
      li.appendChild(span);
      features.appendChild(li);
    }

    side.append(logo, name, sub, tagline, features);

    // ── Panel de formulario (derecha): directo sobre el canvas ──
    const main = document.createElement('div');
    main.className = 'auth-main';

    const top = document.createElement('div');
    top.className = 'auth-main__top';
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'btn btn--ghost btn--sm';
    back.title = 'Volver al editor';
    back.appendChild(Icon('arrow-left', 14));
    back.appendChild(document.createTextNode('Volver al editor'));
    back.addEventListener('click', () => navigate('#/editor'));
    top.appendChild(back);

    const center = document.createElement('div');
    center.className = 'auth-main__center';

    // Pestañas
    const tabs = document.createElement('div');
    tabs.className = 'auth-tabs';
    this.tabLogin = this.makeTab('Iniciar sesión', true, () => this.showTab('login'));
    this.tabRegister = this.makeTab('Registrarse', false, () => this.showTab('register'));
    tabs.append(this.tabLogin, this.tabRegister);

    // Caja de error compartida (se rellena según el formulario activo)
    this.errorBox = document.createElement('div');
    this.errorBox.className = 'auth-error';
    this.errorBox.setAttribute('role', 'alert');

    // Formulario de login
    this.formLogin = document.createElement('form');
    this.formLogin.className = 'auth-form';
    this.formLogin.append(
      this.field('Usuario', 'user', this.textInput('login-login', 'username')),
      this.field('Contraseña', 'lock', this.passwordInput('login-password', 'current-password')),
    );
    this.submitLogin = this.submit('Acceder');
    this.formLogin.appendChild(this.submitLogin);
    this.formLogin.addEventListener('submit', (e) => {
      e.preventDefault();
      void this.doLogin();
    });

    // Formulario de registro
    this.formRegister = document.createElement('form');
    this.formRegister.className = 'auth-form';
    this.formRegister.append(
      this.field('Nombre', 'user', this.textInput('reg-nombre', 'name')),
      this.field('Apellido', 'user', this.textInput('reg-apellido', 'family-name')),
      this.field('Usuario', 'at-sign', this.textInput('reg-login', 'username')),
      this.field('Email (opcional)', 'mail', this.textInput('reg-email', 'email')),
      this.field('Contraseña', 'lock', this.passwordInput('reg-password', 'new-password'), 'Mínimo 8 caracteres'),
    );
    this.submitRegister = this.submit('Crear cuenta');
    this.formRegister.appendChild(this.submitRegister);
    this.formRegister.addEventListener('submit', (e) => {
      e.preventDefault();
      void this.doRegister();
    });

    center.append(tabs, this.errorBox, this.formLogin, this.formRegister);
    main.append(top, center);

    this.el.append(side, main);
    this.showTab('login');
  }

  /** Visible: cubre el editor (que sigue montado y vivo detrás). */
  show(): void {
    this.el.hidden = false;
    this.setError(null);
    this.formLogin.querySelector('input')?.focus();
    document.addEventListener('keydown', this.onKey);
  }

  hide(): void {
    this.el.hidden = true;
    document.removeEventListener('keydown', this.onKey);
  }

  isVisible(): boolean {
    return !this.el.hidden;
  }

  private makeTab(label: string, initial: boolean, onSelect: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `auth-tabs__tab${initial ? ' active' : ''}`;
    btn.textContent = label;
    btn.addEventListener('click', onSelect);
    return btn;
  }

  private textInput(id: string, autocomplete: string): HTMLInputElement {
    const el = document.createElement('input');
    el.type = 'text';
    el.id = `${id}-c5a`;
    el.className = 'input';
    el.setAttribute('autocomplete', autocomplete);
    return el;
  }

  /** Input de contraseña (el toggle de visibilidad lo añade field()). */
  private passwordInput(id: string, autocomplete: string): HTMLInputElement {
    const el = document.createElement('input');
    el.type = 'password';
    el.id = `${id}-c5a`;
    el.className = 'input';
    el.setAttribute('autocomplete', autocomplete);
    return el;
  }

  /** Botón ojo/ojo-tachado que alterna la visibilidad de un input password. */
  private passwordToggle(input: HTMLInputElement): HTMLButtonElement {
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'auth-input__toggle';
    toggle.setAttribute('aria-label', 'Mostrar u ocultar la contraseña');
    const eye = Icon('eye', 15);
    const eyeOff = Icon('eye-off', 15);
    eyeOff.style.display = 'none';
    toggle.append(eye, eyeOff);
    toggle.addEventListener('click', () => {
      const visible = input.type === 'text';
      input.type = visible ? 'password' : 'text';
      eye.style.display = visible ? '' : 'none';
      eyeOff.style.display = visible ? 'none' : '';
    });
    return toggle;
  }

  /** Field con icono lucide dentro del input; toggle en passwords y hint opcional. */
  private field(labelText: string, iconName: string, input: HTMLInputElement, hint?: string): HTMLLabelElement {
    const label = document.createElement('label');
    label.className = 'field';
    const span = document.createElement('span');
    span.className = 'field__label';
    span.textContent = labelText;

    const wrap = document.createElement('div');
    wrap.className = 'auth-input';
    wrap.appendChild(Icon(iconName, 15));
    wrap.appendChild(input);
    if (input.type === 'password') wrap.appendChild(this.passwordToggle(input));

    label.append(span, wrap);
    if (hint) {
      const hintEl = document.createElement('span');
      hintEl.className = 'auth-hint';
      hintEl.textContent = hint;
      label.appendChild(hintEl);
    }
    return label;
  }

  private submit(text: string): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'submit';
    btn.className = 'btn btn--primary';
    btn.textContent = text;
    return btn;
  }

  private setError(message: string | null): void {
    this.errorBox.textContent = '';
    this.errorBox.classList.toggle('auth-error--visible', message !== null);
    if (message) {
      this.errorBox.setAttribute('role', 'alert');
      this.errorBox.appendChild(Icon('alert-circle', 14));
      const span = document.createElement('span');
      span.textContent = message;
      this.errorBox.appendChild(span);
    } else {
      this.errorBox.removeAttribute('role');
    }
  }

  /** Estado de carga: spinner + texto en el botón del formulario enviado. */
  private setBusy(busy: boolean, which: 'login' | 'register'): void {
    this.busy = busy;
    const active = which === 'login' ? this.submitLogin : this.submitRegister;
    const other = which === 'login' ? this.submitRegister : this.submitLogin;
    active.disabled = busy;
    other.disabled = busy;
    active.classList.toggle('is-loading', busy);
    active.textContent = busy
      ? (which === 'login' ? 'Accediendo…' : 'Creando cuenta…')
      : (which === 'login' ? 'Acceder' : 'Crear cuenta');
    if (busy) active.prepend(Icon('loader-2', 14));
  }

  /** Muestra Login o Registro y limpia el error de la pestaña anterior. */
  private showTab(which: 'login' | 'register'): void {
    const login = which === 'login';
    this.tabLogin.classList.toggle('active', login);
    this.tabRegister.classList.toggle('active', !login);
    this.formLogin.hidden = !login;
    this.formRegister.hidden = login;
    this.setError(null);
  }

  private async doLogin(): Promise<void> {
    if (this.busy) return;
    const login = (this.formLogin.querySelector('#login-login-c5a') as HTMLInputElement).value.trim();
    const password = (this.formLogin.querySelector('#login-password-c5a') as HTMLInputElement).value;
    const error = validateLogin({ login, password });
    if (error) {
      this.setError(error);
      return;
    }
    this.setBusy(true, 'login');
    this.setError(null);
    try {
      const session = await apiLogin(login, password);
      this.emit(session);
    } catch (err) {
      this.setError(err instanceof ApiError ? err.message : 'Error inesperado al iniciar sesión');
      this.setBusy(false, 'login');
    }
  }

  private async doRegister(): Promise<void> {
    if (this.busy) return;
    const val = (id: string) =>
      (this.formRegister.querySelector(`#${id}-c5a`) as HTMLInputElement).value.trim();
    const nombre = val('reg-nombre');
    const apellido = val('reg-apellido');
    const login = val('reg-login');
    const email = val('reg-email');
    const password = (this.formRegister.querySelector('#reg-password-c5a') as HTMLInputElement).value;

    const error = validateRegister({ nombre, apellido, login, email, password });
    if (error) {
      this.setError(error);
      return;
    }
    this.setBusy(true, 'register');
    this.setError(null);
    try {
      const session = await apiRegister({
        nombre,
        apellido,
        login,
        password,
        ...(email ? { emailPublico: email } : {}),
      });
      this.emit(session);
    } catch (err) {
      this.setError(err instanceof ApiError ? err.message : 'Error inesperado al registrarse');
      this.setBusy(false, 'register');
    }
  }

  private emit(session: AuthSession): void {
    this.setBusy(false, 'login');
    this.onAuthed(session);
  }
}
