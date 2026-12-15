// D86: los 6 colores de sector se distinguen entre sí y de los colores con significado (índigo, cian, fucsia, azul pizarra de
// cripto y los tres estados), y cumplen contraste AA. Los colores salen del CSS real, no de una copia.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SECTORES } from './sectores.ts';

const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
const variable = (nombre: string): string => {
  const m = css.match(new RegExp(`--${nombre}:\\s*(#[0-9a-fA-F]{6})`));
  assert.ok(m, `falta --${nombre}`);
  return m[1]!.toLowerCase();
};
const tonoDe = (sector: string) => {
  const m = css.match(new RegExp(`\\.sector-${sector}\\s*\\{([^}]*)\\}`));
  assert.ok(m, `falta .sector-${sector}`);
  const get = (n: string) => m[1]!.match(new RegExp(`--${n}:\\s*(#[0-9a-fA-F]{6})`))![1]!.toLowerCase();
  return { tono: get('tono'), suave: get('tono-suave'), claro: get('tono-claro') };
};

type RGB = [number, number, number];
const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as RGB;
const lineal = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luminancia = (c: RGB) => { const [r, g, b] = c.map(lineal) as RGB; return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contraste = (a: RGB, b: RGB) => { const [x, y] = [luminancia(a), luminancia(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const mezcla = (a: RGB, b: RGB, pctA: number): RGB => a.map((v, i) => v * pctA + b[i]! * (1 - pctA)) as RGB;
function oklab(c: RGB): RGB {
  const [r, g, b] = c.map(lineal) as RGB;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
/** Distancia perceptual en OKLab, por 100: ~2 apenas se nota, más de 8 se distingue a simple vista. */
const distancia = (a: string, b: string) => Math.hypot(...oklab(rgb(a)).map((v, i) => v - oklab(rgb(b))[i]!)) * 100;

const NUEVOS = ['minorista', 'salud', 'turismo'];
const RESERVADOS: Record<string, string> = {
  indigo: variable('c-caja'), cian: variable('c-web'), fucsia: variable('c-efectivo'), cripto: variable('c-cripto'),
  ok: variable('ok'), atencion: variable('atencion'), riesgo: variable('riesgo'),
};
const BLANCO: RGB = [1, 1, 1];

test('D86: hay un color definido para cada uno de los 6 sectores', () => {
  assert.equal(SECTORES.length, 6);
  for (const s of SECTORES) tonoDe(s);
});

test('D86: los 6 colores de sector se distinguen entre sí', () => {
  for (let i = 0; i < SECTORES.length; i++) for (let j = i + 1; j < SECTORES.length; j++) {
    const d = distancia(tonoDe(SECTORES[i]!).tono, tonoDe(SECTORES[j]!).tono);
    assert.ok(d >= 8, `${SECTORES[i]} y ${SECTORES[j]}: ${d.toFixed(1)}`);
  }
});

test('D86: los colores nuevos no se confunden con índigo, cian, fucsia, el azul pizarra de cripto ni los estados', () => {
  for (const s of NUEVOS) for (const [nombre, color] of Object.entries(RESERVADOS)) {
    const d = distancia(tonoDe(s).tono, color);
    assert.ok(d >= 8, `${s} y ${nombre}: ${d.toFixed(1)}`);
  }
});

test('D86: contraste AA de los colores nuevos: ícono 3:1, texto del chip 4,5:1, ícono de la barra lateral 3:1', () => {
  for (const s of NUEVOS) {
    const { tono, suave, claro } = tonoDe(s);
    assert.ok(contraste(rgb(tono), rgb(suave)) >= 3, `${s}: ícono sobre su fondo suave ${contraste(rgb(tono), rgb(suave)).toFixed(2)}`);
    const textoChip = mezcla(rgb(tono), [0, 0, 0], 0.65); // .chip-sector: color-mix(tono 65%, negro)
    assert.ok(contraste(textoChip, rgb(suave)) >= 4.5, `${s}: texto del chip ${contraste(textoChip, rgb(suave)).toFixed(2)}`);
    const nav = rgb(variable('nav-fondo'));
    const fondoIcono = mezcla(rgb(claro), nav, 0.16); // .barra-lateral .icono-nav
    assert.ok(contraste(rgb(claro), fondoIcono) >= 3, `${s}: ícono de la barra lateral ${contraste(rgb(claro), fondoIcono).toFixed(2)}`);
    assert.ok(contraste(rgb(claro), nav) >= 4.5, `${s}: --tono-claro sobre la barra ${contraste(rgb(claro), nav).toFixed(2)}`);
    assert.ok(contraste(rgb(tono), BLANCO) >= 3, `${s}: franja sobre blanco`);
  }
});
