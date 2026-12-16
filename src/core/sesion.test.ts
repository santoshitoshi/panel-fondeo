import { test } from 'node:test';
import assert from 'node:assert/strict';
import { configuracionDeAcceso, crearToken, leerSesion, esRutaPublica, DURACION_SESION_MS } from './sesion.ts';

const secreto = 'secreto-de-prueba';
const analista = { usuario: 'analista', rol: 'analista' } as const;

test('configuracionDeAcceso usa el secreto de demo si no hay variable, y toma AUTH_SECRETO si existe', () => {
  assert.ok(configuracionDeAcceso({}).secreto.length > 0);
  assert.equal(configuracionDeAcceso({ AUTH_SECRETO: ' s ' }).secreto, 's');
  assert.equal(configuracionDeAcceso({ AUTH_SECRETO: '  ' }).secreto, configuracionDeAcceso({}).secreto);
});

test('en producción no hay secreto de demo: falta, vacío o el valor del código lanzan un error que dice qué cargar', () => {
  const porDefecto = configuracionDeAcceso({}).secreto;
  for (const AUTH_SECRETO of [undefined, '  ', porDefecto]) {
    assert.throws(() => configuracionDeAcceso({ NODE_ENV: 'production', AUTH_SECRETO }), /AUTH_SECRETO/);
  }
  assert.equal(configuracionDeAcceso({ NODE_ENV: 'production', AUTH_SECRETO: 's' }).secreto, 's');
  assert.equal(configuracionDeAcceso({ NODE_ENV: 'development' }).secreto, porDefecto);
});

test('un token recién creado devuelve el usuario y el rol', async () => {
  for (const rol of ['analista', 'supervisor', 'administrador'] as const) {
    const t = await crearToken({ usuario: 'u', rol }, secreto, 1_000);
    assert.deepEqual(await leerSesion(t, secreto, 2_000), { usuario: 'u', rol });
  }
});

test('un token vence después de la duración de la sesión', async () => {
  const t = await crearToken(analista, secreto, 1_000);
  assert.notEqual(await leerSesion(t, secreto, 1_000 + DURACION_SESION_MS - 1), null);
  assert.equal(await leerSesion(t, secreto, 1_000 + DURACION_SESION_MS + 1), null);
});

test('un token de otro secreto, alterado o mal formado no da sesión', async () => {
  const t = await crearToken(analista, secreto, 1_000);
  assert.equal(await leerSesion(t, 'otro-secreto', 2_000), null);
  const [u, r, , f] = t.split('.');
  assert.equal(await leerSesion(`${u}.${r}.${9_999_999_999_999}.${f}`, secreto, 2_000), null);
  for (const malo of ['basura', '', undefined, 'a.b.c', `${t}.extra`]) assert.equal(await leerSesion(malo, secreto, 2_000), null);
});

test('el rol va firmado: cambiarlo en la cookie invalida la sesión (analista no puede hacerse administrador)', async () => {
  const t = await crearToken(analista, secreto, 1_000);
  const [u, , v, f] = t.split('.');
  assert.equal(await leerSesion(`${u}.administrador.${v}.${f}`, secreto, 2_000), null);
  assert.equal(await leerSesion(`${u}.superusuario.${v}.${f}`, secreto, 2_000), null);
});

test('rutas públicas: solo /login', () => {
  assert.equal(esRutaPublica('/login'), true);
  assert.equal(esRutaPublica('/'), false);
  assert.equal(esRutaPublica('/rubro/salon'), false);
  assert.equal(esRutaPublica('/informe/c1/pdf'), false);
  assert.equal(esRutaPublica('/login/otra'), false);
});
