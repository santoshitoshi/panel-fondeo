// D109: desde Agentes se va al detalle de un comercio y se puede volver.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conOrigen, hrefComercioDesdeAgentes, vieneDeAgentes } from './origen.ts';
import { conFechaEnHref } from './fechaDatos.ts';

test('el enlace al comercio dice que se llegó desde Agentes y admite la fecha elegida', () => {
  assert.equal(hrefComercioDesdeAgentes('c-salon'), '/comercio/c-salon?desde=agentes');
  assert.equal(conFechaEnHref(hrefComercioDesdeAgentes('c-salon'), '2026-12-05', '2026-12-13'), '/comercio/c-salon?desde=agentes&fecha=2026-12-05');
});

test('solo el valor conocido cuenta como origen', () => {
  assert.equal(vieneDeAgentes('agentes'), true);
  assert.equal(vieneDeAgentes('otro'), false);
  assert.equal(vieneDeAgentes(['agentes']), false);
  assert.equal(vieneDeAgentes(undefined), false);
});

test('los selectores de la misma pantalla conservan el origen; los enlaces a otras no lo arrastran', () => {
  assert.equal(conOrigen('?periodo=30', 'agentes'), '?periodo=30&desde=agentes');
  assert.equal(conOrigen('/', 'agentes'), '/');
  assert.equal(conOrigen('/sector/salud', 'agentes'), '/sector/salud');
  assert.equal(conOrigen('?periodo=30', null), '?periodo=30');
  assert.equal(conOrigen('?periodo=30', 'otro'), '?periodo=30');
});
