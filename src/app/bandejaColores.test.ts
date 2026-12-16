// D107: chips, secciones, pestañas y bloque de contacto de la bandeja llevan texto blanco con contraste AA. Los colores salen del CSS real.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PARTES } from '../core/bandeja.ts';

const css = readFileSync(new URL('./globals.css', import.meta.url), 'utf8');

const luminancia = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const aaConBlanco = (fondo: string) => assert.ok(1.05 / (luminancia(fondo) + 0.05) >= 4.5, `blanco sobre ${fondo}: ${(1.05 / (luminancia(fondo) + 0.05)).toFixed(2)}`);
const buscar = (patron: RegExp): string => {
  const m = css.match(patron);
  assert.ok(m, `falta ${patron}`);
  return m[1]!;
};

test('D107: cada tipo de mensaje tiene su color, el mismo en la tarjeta y en el chip, con texto blanco AA', () => {
  const colores = PARTES.map((p) => buscar(new RegExp(`\\.bj-tarjeta\\[data-tipo='${p}'\\], \\.bj-chip\\[data-parte='${p}'\\] \\{ --bj-color: (#[0-9a-f]{6})`)));
  colores.forEach(aaConBlanco);
  assert.equal(new Set(colores).size, PARTES.length);
});

test('D107: pestañas, secciones y contacto directo con texto blanco AA', () => {
  aaConBlanco(buscar(/\.bj-cabeza \{[^}]*background: (#[0-9a-f]{6})/));
  aaConBlanco(buscar(/\.bj-contacto summary \{[^}]*background: (#[0-9a-f]{6})/));
  for (const s of [/\.bj-seccion \{ --bj-color: (#[0-9a-f]{6})/, /data-seccion='informes'\] \{ --bj-color: (#[0-9a-f]{6})/, /data-seccion='prestamista'\] \{ --bj-color: (#[0-9a-f]{6})/]) aaConBlanco(buscar(s));
});

test('D107: las etiquetas de la bandeja no bajan de 13 px (0.8667rem)', () => {
  for (const linea of css.split('\n').filter((l) => l.startsWith('.bj'))) {
    for (const [, rem] of linea.matchAll(/font-size: ([\d.]+)rem/g)) assert.ok(Number(rem) >= 0.8667, linea.slice(0, 40));
  }
});

const regla = (selector: string) => {
  const linea = css.split('\n').find((l) => l.startsWith(selector));
  assert.ok(linea, `falta la regla ${selector}`);
  return linea;
};
const valor = (selector: string, propiedad: string) => {
  const m = regla(selector).match(new RegExp(`(?<![-\\w])${propiedad}: ([^;]+);`));
  assert.ok(m, `falta ${propiedad} en ${selector}`);
  return m[1]!;
};

test('D108: "Cobranza" va en el carmesí del aviso firme, no en el violeta de los botones', () => {
  assert.equal(buscar(/\.bj-seccion \{ --bj-color: (#[0-9a-f]{6})/), buscar(/\.bj-chip\[data-parte='firme'\] \{ --bj-color: (#[0-9a-f]{6})/));
});

test('D108: los títulos de sección miden lo mismo que el de la bandeja', () => {
  assert.equal(valor('.bj-seccion-cabeza h3 {', 'font-size'), valor('.bj-pestania {', 'font-size'));
});

test('D108: filtros y botón de lote miden 40 px o más, con texto de 15 px, y el filtro activo es sólido', () => {
  const comun = '.bj-filtro, .bj-lote-todos {';
  assert.ok(parseFloat(valor(comun, 'min-height')) * 15 >= 40);
  assert.equal(valor(comun, 'font-size'), '1rem');
  aaConBlanco(buscar(/\.bj-filtro\[aria-pressed='true'\] \{ background: (#[0-9a-f]{6})/));
});

test('D108: el indicador de pestaña se desliza en 200 ms y no con prefers-reduced-motion', () => {
  assert.match(regla('.bj-cabeza::before {'), /transition: transform 200ms/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{ \.bj-cabeza::before,[^{]*\{ transition: none; \}/);
});
