// D93: la barra lateral de vidrio cumple AA en el peor caso, un píxel blanco del fondo detrás de cada tarjeta.
// Los colores salen del CSS real, no de una copia.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('./globals.css', import.meta.url), 'utf8');

type Color = [number, number, number, number];
const color = (nombre: string): Color => {
  const m = css.match(new RegExp(`--${nombre}:\\s*(#[0-9a-fA-F]{6}|rgba\\([^)]*\\))`));
  assert.ok(m, `falta --${nombre}`);
  const v = m[1]!;
  if (v.startsWith('#')) return [...[1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16)), 1] as Color;
  return v.slice(5, -1).split(',').map(Number) as Color;
};
const sobre = (arriba: Color, abajo: Color): Color => [0, 1, 2].map((i) => arriba[i]! * arriba[3] + abajo[i]! * (1 - arriba[3])).concat(1) as Color;
const luminancia = (c: Color) => {
  const [r, g, b] = c.slice(0, 3).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a: Color, b: Color) => { const [x, y] = [luminancia(a), luminancia(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const BLANCO: Color = [255, 255, 255, 1];
const aa = (texto: string, fondo: Color) => {
  const c = contraste(color(texto), fondo);
  assert.ok(c >= 4.5, `--${texto}: ${c.toFixed(2)}`);
};

test('D93: el texto sobre cada tarjeta de vidrio cumple 4,5:1 aunque detrás haya blanco', () => {
  for (const vidrio of ['bl-vidrio', 'bl-vidrio-hover', 'bl-vidrio-activo']) {
    aa('bl-texto', sobre(color(vidrio), BLANCO));
    aa('bl-texto-suave', sobre(color(vidrio), BLANCO));
  }
});

test('D93: la marca, sin tarjeta, cumple 4,5:1 sobre la capa oscura de arriba', () => {
  aa('bl-texto', sobre(color('bl-velo-arriba'), BLANCO));
});

test('D93: el conteo de Riesgo y las dos puntas del avatar cumplen 4,5:1 con texto blanco', () => {
  for (const fondo of ['bl-riesgo', 'bl-avatar-cian', 'bl-avatar-violeta']) aa('bl-texto', color(fondo));
});

test('D93: el ícono blanco cumple 3:1 sobre el color de Inicio, Agentes y cada sector', () => {
  for (const clase of ['rubro-inicio', 'rubro-agentes', 'sector-agropecuario', 'sector-gastronomia', 'sector-comercio-y-servicios', 'sector-salud', 'sector-turismo']) {
    const tono = css.match(new RegExp(`\\.${clase}\\s*\\{[^}]*--tono:\\s*(#[0-9a-fA-F]{6})`))![1]!;
    const c = contraste(BLANCO, [...[1, 3, 5].map((i) => parseInt(tono.slice(i, i + 2), 16)), 1] as Color);
    assert.ok(c >= 3, `${clase}: ${c.toFixed(2)}`);
  }
});

test('D102: la barra flota a 12 px de los bordes, con esquinas de 20 px, y la columna le hace lugar', () => {
  assert.match(css, /\.bl-barra\s*\{[^}]*margin:\s*12px 0 12px 12px[^}]*border-radius:\s*20px/);
  assert.match(css, /grid-template-columns:\s*calc\(17\.2rem \+ 12px\)/);
});

test('D102: el indicador activo se mueve solo con transform, 250 ms y ease-out', () => {
  assert.match(css, /\.bf-indicador\[data-bf-desliza\]\s*\{\s*transition:\s*transform 250ms var\(--ease-out\);?\s*\}/);
});

test('D102: el fondo vivo se detiene con la pestaña oculta y se apaga con reducir movimiento', () => {
  assert.match(css, /\.bf-fondo\[data-bf-pausa\] \*\s*\{[^}]*animation-play-state:\s*paused/);
  const bloques = css.split('@media (prefers-reduced-motion: reduce)').slice(1);
  assert.ok(bloques.some((b) => /\.bf-foto, \.bf-particula\s*\{[^}]*animation:\s*none/.test(b)));
  assert.ok(bloques.some((b) => /\.bf-indicador\[data-bf-desliza\]\s*\{[^}]*transition:\s*none/.test(b)));
});
