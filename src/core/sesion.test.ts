import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  configuracionDeAcceso,
  verificarCredenciales,
  crearToken,
  verificarToken,
  esRutaPublica,
  DURACION_SESION_MS,
} from './sesion.ts';

const config = { usuario: 'analista', clave: 'demo123', secreto: 'secreto-de-prueba' };

test('configuracionDeAcceso usa los valores de demo si no hay variables', () => {
  const c = configuracionDeAcceso({});
  assert.equal(c.usuario, 'analista');
  assert.equal(c.clave, 'demo123');
  assert.ok(c.secreto.length > 0);
});

test('configuracionDeAcceso toma las variables de entorno', () => {
  const c = configuracionDeAcceso({ AUTH_USUARIO: 'ana', AUTH_CLAVE: 'x', AUTH_SECRETO: 's' });
  assert.deepEqual(c, { usuario: 'ana', clave: 'x', secreto: 's' });
});

test('configuracionDeAcceso ignora variables vacías', () => {
  assert.equal(configuracionDeAcceso({ AUTH_USUARIO: '  ' }).usuario, 'analista');
});

test('verificarCredenciales acepta solo el par exacto', () => {
  assert.equal(verificarCredenciales('analista', 'demo123', config), true);
  assert.equal(verificarCredenciales('analista', 'demo124', config), false);
  assert.equal(verificarCredenciales('Analista', 'demo123', config), false);
  assert.equal(verificarCredenciales('', '', config), false);
  assert.equal(verificarCredenciales('analista', 'demo1234', config), false);
});

test('el usuario se compara sin espacios sobrantes', () => {
  assert.equal(verificarCredenciales(' analista ', 'demo123', config), true);
});

test('un token recién creado es válido', async () => {
  const t = await crearToken('analista', config.secreto, 1_000);
  assert.equal(await verificarToken(t, config.secreto, 2_000), true);
});

test('un token vence después de la duración de la sesión', async () => {
  const t = await crearToken('analista', config.secreto, 1_000);
  assert.equal(await verificarToken(t, config.secreto, 1_000 + DURACION_SESION_MS - 1), true);
  assert.equal(await verificarToken(t, config.secreto, 1_000 + DURACION_SESION_MS + 1), false);
});

test('un token con otro secreto, alterado o mal formado es inválido', async () => {
  const t = await crearToken('analista', config.secreto, 1_000);
  assert.equal(await verificarToken(t, 'otro-secreto', 2_000), false);
  const [u, , f] = t.split('.');
  assert.equal(await verificarToken(`${u}.${9_999_999_999_999}.${f}`, config.secreto, 2_000), false);
  assert.equal(await verificarToken('basura', config.secreto, 2_000), false);
  assert.equal(await verificarToken('', config.secreto, 2_000), false);
  assert.equal(await verificarToken(undefined, config.secreto, 2_000), false);
});

test('rutas públicas: solo /login', () => {
  assert.equal(esRutaPublica('/login'), true);
  assert.equal(esRutaPublica('/'), false);
  assert.equal(esRutaPublica('/rubro/salon'), false);
  assert.equal(esRutaPublica('/informe/c1/pdf'), false);
  assert.equal(esRutaPublica('/login/otra'), false);
});
