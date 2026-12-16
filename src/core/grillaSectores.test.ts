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

/** D98: cada tarjeta parte de un ancho y crece, así la última fila llena todo el ancho. */
const anchos = [...css.matchAll(/(?:@media \(min-width: (\d+)px\)\s*\{\s*)?\.tarjetas-rubro > li\s*\{[^}]*flex:\s*1 1 (\d+)%/g)].map((m) => [Number(m[1] ?? 0), Number(m[2])]);

test('una columna en angostas, dos desde 760 px y tres desde 1280 px, sin huecos en la última fila', () => {
  assert.match(css, /\.tarjetas-rubro\s*\{[^}]*display:\s*flex;[^}]*flex-wrap:\s*wrap/);
  assert.deepEqual(anchos, [[0, 100], [760, 40], [1280, 30]]);
  // Con grow 1: 40% entran dos por fila y 30% tres; nunca cuatro (haría falta 25% o menos).
  for (const [, ancho] of anchos) assert.ok(Math.floor(100 / ancho!) <= MAX_COLUMNAS, String(ancho));
});
