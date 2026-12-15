/**
 * Tests de los validadores puros de la vista de autenticación (#/login, C5a).
 * Los mensajes deben coincidir con los del antiguo AuthModal (comportamiento
 * C5a preservado) y con el contrato del server (contraseña mín. 8).
 */
import { describe, it, expect } from 'vitest';
import { validateLogin, validateRegister } from '../src/ui/AuthView';

describe('validateLogin', () => {
  it('ok con usuario y contraseña', () => {
    expect(validateLogin({ login: 'admin', password: 'admin123' })).toBeNull();
  });

  it('exige usuario y contraseña', () => {
    expect(validateLogin({ login: '', password: 'x' })).toBe('Usuario y contraseña son obligatorios');
    expect(validateLogin({ login: 'admin', password: '' })).toBe('Usuario y contraseña son obligatorios');
  });
});

describe('validateRegister', () => {
  const base = { nombre: 'Adrián', apellido: 'G', login: 'admin', email: '', password: 'admin123' };

  it('ok con los campos obligatorios', () => {
    expect(validateRegister(base)).toBeNull();
  });

  it('exige nombre, apellido y usuario', () => {
    expect(validateRegister({ ...base, nombre: '' })).toBe('Nombre, apellido y usuario son obligatorios');
    expect(validateRegister({ ...base, apellido: '' })).toBe('Nombre, apellido y usuario son obligatorios');
    expect(validateRegister({ ...base, login: '' })).toBe('Nombre, apellido y usuario son obligatorios');
  });

  it('exige contraseña de al menos 8 caracteres', () => {
    expect(validateRegister({ ...base, password: 'admin' })).toBe('La contraseña debe tener al menos 8 caracteres');
  });
});
