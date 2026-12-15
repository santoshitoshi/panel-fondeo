import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ESTADO_LOGIN_INICIAL, estadoConError } from './login.ts';

test('el estado inicial no tiene error y el usuario está vacío', () => {
  assert.deepEqual(ESTADO_LOGIN_INICIAL, { error: null, usuario: '' });
});

test('tras un error el usuario escrito se conserva tal cual (la contraseña nunca viaja de vuelta)', () => {
  const e = estadoConError('  Analista ', 'Usuario o contraseña incorrectos.');
  assert.equal(e.error, 'Usuario o contraseña incorrectos.');
  assert.equal(e.usuario, '  Analista ');
  assert.deepEqual(Object.keys(e).sort(), ['error', 'usuario']);
});

test('un usuario absurdamente largo se recorta para no devolver basura', () => {
  assert.equal(estadoConError('x'.repeat(500), 'e').usuario.length, 64);
});
