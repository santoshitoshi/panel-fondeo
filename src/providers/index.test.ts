// Contrato de crearProviders: la fecha de corte sale de Providers (D3), no de mock/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearProviders } from './index.ts';

test("crearProviders('mock').fechaCorte() es 2026-12-13", () => {
  assert.equal(crearProviders('mock').fechaCorte(), '2026-12-13');
});

test('claude: dos copias del módulo en el mismo proceso comparten la instancia (D121)', async () => {
  // Next empaqueta por separado la acción de servidor (panel) y la ruta (PDF): si cada copia tuviera
  // su instancia, un fallo recordado por una no lo vería la otra y el PDF podría decir algo distinto.
  const especificador: string = './index.ts?otra-copia';
  const otra = (await import(especificador)) as typeof import('./index.ts');
  assert.notEqual(otra.crearProviders, crearProviders);
  assert.equal(otra.crearProviders('claude'), crearProviders('claude'));
});
