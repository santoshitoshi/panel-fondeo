// La grilla de sectores de Inicio nunca pasa de 3 columnas, a ningún ancho (D87). Se lee el CSS real: si alguien agrega una regla
// con más columnas para pantallas muy anchas (2400 px, por ejemplo), este test falla.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
const MAX_COLUMNAS = 3;

/** Todas las reglas `.tarjetas-rubro { ... }`, también las que están dentro de un @media. */
const reglas = [...css.matchAll(/\.tarjetas-rubro\s*\{([^}]*)\}/g)].map((m) => m[1]!);

test('hay reglas para la grilla de sectores', () => {
  assert.ok(reglas.length >= 1);
});

test('ninguna regla de la grilla de sectores pide más de 3 columnas', () => {
  for (const r of reglas) {
    const m = r.match(/grid-template-columns:\s*([^;]+);?/);
    if (m === null) continue;
    const repeticion = m[1]!.match(/repeat\(\s*(\d+|auto-fill|auto-fit)\s*,/);
    assert.notEqual(repeticion?.[1], 'auto-fill', 'auto-fill suma columnas en pantallas anchas');
    assert.notEqual(repeticion?.[1], 'auto-fit', 'auto-fit suma columnas en pantallas anchas');
    if (repeticion !== null && repeticion !== undefined) assert.ok(Number(repeticion[1]) <= MAX_COLUMNAS, m[1]);
    else {
      // Sin repeat(): cuenta las pistas escritas a mano (`1fr 1fr 1fr 1fr`).
      assert.ok(m[1]!.trim().split(/\s+/).length <= MAX_COLUMNAS, m[1]);
    }
  }
});

test('el tope de 3 columnas se alcanza (3×2 con los 6 sectores) y no hay un ancho máximo que lo deshaga', () => {
  assert.match(css, /@media \(min-width: 1280px\)\s*\{\s*\.tarjetas-rubro\s*\{\s*grid-template-columns:\s*repeat\(3,/);
  assert.ok(!/@media \(min-width: (?:1[3-9]\d{2}|[2-9]\d{3})px\)\s*\{\s*\.tarjetas-rubro/.test(css), 'ninguna regla extra de .tarjetas-rubro para anchos mayores');
});
