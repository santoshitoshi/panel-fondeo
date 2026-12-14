// Contrato de crearProviders: la fecha de corte sale de Providers (D3), no de mock/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearProviders } from './index.ts';

test("crearProviders('mock').fechaCorte() es 2026-12-13", () => {
  assert.equal(crearProviders('mock').fechaCorte(), '2026-12-13');
});
