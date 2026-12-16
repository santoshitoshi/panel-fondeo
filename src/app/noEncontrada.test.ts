// D119: la página de "no encontrado" es propia. La de Next está en inglés y sigue el modo oscuro del sistema: texto blanco sobre el fondo claro de la app.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const leer = (ruta: string): string => {
  const url = new URL(ruta, import.meta.url);
  assert.ok(existsSync(url), `falta ${ruta}`);
  return readFileSync(url, 'utf8');
};

test('D119: hay página propia de "no encontrado", dentro y fuera del panel, en español', () => {
  for (const ruta of ['./not-found.tsx', './(panel)/not-found.tsx']) assert.match(leer(ruta), /NoEncontrada/);
  assert.match(leer('../ui/componentes/NoEncontrada.tsx'), /No encontramos esta página/);
});
