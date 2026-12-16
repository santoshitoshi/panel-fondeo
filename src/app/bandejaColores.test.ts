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

test('D109: el carmesí queda solo para el aviso firme; las secciones usan otro color', () => {
  const firme = buscar(/\.bj-chip\[data-parte='firme'\] \{ --bj-color: (#[0-9a-f]{6})/);
  assert.notEqual(buscar(/\.bj-seccion \{ --bj-color: (#[0-9a-f]{6})/), firme);
});

test('D109: títulos de sección casi negros, sin el color de la sección', () => {
  assert.equal(valor('.bj-seccion-cabeza h3 {', 'color'), 'var(--texto)');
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

const contraste = (a: string, b: string) => {
  const [alto, bajo] = [luminancia(a), luminancia(b)].sort((x, y) => y - x) as [number, number];
  return (alto + 0.05) / (bajo + 0.05);
};
const hex = (selector: string, propiedad: string) => {
  const v = valor(selector, propiedad);
  return v === '#fff' ? '#ffffff' : v;
};

test('D109: pestañas claras con contraste AA, activas e inactivas', () => {
  const fondo = hex('.bj-cabeza {', 'background');
  assert.ok(contraste(hex('.bj-pestania {', 'color'), fondo) >= 4.5);
  assert.ok(contraste(hex(".bj-pestania[aria-selected='true'] {", 'color'), '#ffffff') >= 4.5);
  assert.ok(contraste(hex('.bj-pestania-cuenta {', 'color'), hex('.bj-pestania-cuenta {', 'background')) >= 4.5);
});

test('D109: "Agentes activos" en gris cuando no hay ninguno, con la misma tinta que los agentes apagados y transición de 200 ms', () => {
  const gris = buscar(/\.ag-tarjeta\[data-apagado\] \{ --ag-banda: (#[0-9a-f]{6})/);
  assert.equal(buscar(/\.ag-resumen \.kb-verde\.ag-sin-activos \{ --agv-verde: (#[0-9a-f]{6})/), gris);
  aaConBlanco(gris);
  assert.match(regla('.ag-resumen .kb-banda, .ag-resumen .kb-icono {'), /200ms/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{ \.ag-resumen \.kb-banda, \.ag-resumen \.kb-icono \{ transition: none; \} \}/);
});

test('D110: un botón bloqueado por el rol se lee con contraste AA y sin transparencia', () => {
  const sel = 'button.boton[data-motivo]:disabled {';
  assert.ok(contraste(hex(sel, 'color'), hex(sel, 'background')) >= 4.5);
  assert.equal(valor(sel, 'opacity'), '1');
});
