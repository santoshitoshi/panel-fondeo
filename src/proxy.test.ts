import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server.js';
import { proxy } from './proxy.ts';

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
