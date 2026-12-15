/**
 * ui/AuthView.ts — Vista #/login: Iniciar sesión / Registrarse (C5a).
 *
 * Sustituye al antiguo AuthModal: misma lógica de formularios (validación,
 * apiLogin/apiRegister, errores del contrato en caja roja con el `message`
 * amigable) pero con wrapper de VISTA gestionada por el router hash (ver
 * main.ts): página a pantalla completa que cubre el editor montado detrás.
 * "Volver al editor" y Esc navegan a #/editor (nada se cierra: el editor
 * sigue vivo con su documento intacto).
 */
import { apiLogin, apiRegister, ApiError } from '../io/api';
import type { AuthSession } from '../io/session';
import { navigate } from '../router';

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

    const card = document.createElement('div');
    card.className = 'modal auth-view__card';

    // Cabecera: título + volver al editor
    const head = document.createElement('div');
    head.className = 'auth-view__head';
    const title = document.createElement('h2');
    title.className = 'auth-view__title';
    title.textContent = 'Cuenta de Iliac';
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'btn btn--ghost btn--sm';
    back.title = 'Volver al editor';
    back.textContent = 'Volver al editor';
    back.addEventListener('click', () => navigate('#/editor'));
    head.append(title, back);
    card.appendChild(head);

    // Pestañas
    const tabs = document.createElement('div');
    tabs.className = 'auth-tabs';
    this.tabLogin = this.makeTab('Iniciar sesión', true, () => this.showTab('login'));
    this.tabRegister = this.makeTab('Registrarse', false, () => this.showTab('register'));
    tabs.append(this.tabLogin, this.tabRegister);
    card.appendChild(tabs);

    // Caja de error compartida (se rellena según el formulario activo)
    this.errorBox = document.createElement('div');
    this.errorBox.className = 'auth-error';
    card.appendChild(this.errorBox);

    // Formulario de login
    this.formLogin = document.createElement('form');
    this.formLogin.className = 'auth-form';
    this.formLogin.append(
      this.field('Usuario', this.input('text', 'login-login', '')),
      this.field('Contraseña', this.input('password', 'login-password', '')),
    );
    this.submitLogin = this.submit('Entrar');
    this.formLogin.appendChild(this.submitLogin);
    this.formLogin.addEventListener('submit', (e) => {
      e.preventDefault();
      void this.doLogin();
    });
    card.appendChild(this.formLogin);

    // Formulario de registro
    this.formRegister = document.createElement('form');
    this.formRegister.className = 'auth-form';
    this.formRegister.append(
      this.field('Nombre', this.input('text', 'reg-nombre', '')),
      this.field('Apellido', this.input('text', 'reg-apellido', '')),
      this.field('Usuario', this.input('text', 'reg-login', '')),
      this.field('Email (opcional)', this.input('email', 'reg-email', '')),
      this.field('Contraseña (mín. 8)', this.input('password', 'reg-password', '')),
    );
    this.submitRegister = this.submit('Crear cuenta');
    this.formRegister.appendChild(this.submitRegister);
    this.formRegister.addEventListener('submit', (e) => {
      e.preventDefault();
      void this.doRegister();
    });
    card.appendChild(this.formRegister);

    this.el.appendChild(card);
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

  private input(type: string, id: string, placeholder: string): HTMLInputElement {
    const el = document.createElement('input');
    el.type = type;
    el.id = `${id}-c5a`;
    el.className = 'input';
    el.placeholder = placeholder;
    el.autocomplete = type === 'password' ? 'current-password' : 'username';
    return el;
  }

  private field(labelText: string, input: HTMLInputElement): HTMLLabelElement {
    const label = document.createElement('label');
    label.className = 'field';
    const span = document.createElement('span');
    span.className = 'field__label';
    span.textContent = labelText;
    label.append(span, input);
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
    if (message) this.errorBox.textContent = message;
  }

  private setBusy(busy: boolean): void {
    this.busy = busy;
    this.submitLogin.disabled = busy;
    this.submitRegister.disabled = busy;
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
    this.setBusy(true);
    this.setError(null);
    try {
      const session = await apiLogin(login, password);
      this.emit(session);
    } catch (err) {
      this.setError(err instanceof ApiError ? err.message : 'Error inesperado al iniciar sesión');
      this.setBusy(false);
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
    this.setBusy(true);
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
      this.setBusy(false);
    }
  }

  private emit(session: AuthSession): void {
    this.setBusy(false);
    this.onAuthed(session);
  }
}
