import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server.js';
import { config, proxy } from './proxy.ts';

const pedir = (ruta: string, cookie?: string) =>
  proxy(new NextRequest(`http://localhost:3000${ruta}`, cookie === undefined ? {} : { headers: { cookie } }));

test('sin sesión, el PDF del cliente y las demás rutas de informe redirigen a /login', async () => {
  for (const ruta of ['/informe/c-salon/cliente/pdf', '/informe/c-salon/cliente/pdf?mes=2026-11', '/informe/c-salon/pdf', '/informe/c-salon/analisis/pdf', '/comercio/c-salon']) {
    const r = await pedir(ruta);
    assert.equal(r.status, 307, ruta);
    assert.equal(new URL(r.headers.get('location')!).pathname, '/login', ruta);
  }
});

test('con una cookie de sesión inválida, el PDF del cliente también redirige a /login', async () => {
  const r = await pedir('/informe/c-salon/cliente/pdf', 'sesion_panel=falsa');
  assert.equal(r.status, 307);
  assert.equal(new URL(r.headers.get('location')!).pathname, '/login');
});

test('D93: los íconos de la pestaña no pasan por el proxy (el login los ve sin sesión); las rutas de la app sí', () => {
  const pasa = (ruta: string) => new RegExp(`^${config.matcher[0]}$`).test(ruta);
  for (const icono of ['/favicon.ico', '/icon.png', '/apple-icon.png']) assert.equal(pasa(icono), false, icono);
  for (const ruta of ['/', '/agentes', '/informe/c-salon/pdf']) assert.equal(pasa(ruta), true, ruta);
});
