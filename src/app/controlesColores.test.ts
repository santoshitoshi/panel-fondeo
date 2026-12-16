// D118: selectores e interruptores de toda la app: texto >= 4,5:1 y controles >= 3:1. Los colores salen del CSS real.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('./globals.css', import.meta.url), 'utf8');

const buscar = (patron: RegExp): string => {
  const m = css.match(patron);
  assert.ok(m, `falta ${patron}`);
  return m[1]!;
};
const hex = (valor: string): string => {
  const variable = valor.match(/^var\((--[a-z-]+)\)$/);
  const v = variable ? buscar(new RegExp(`${variable[1]}: (#[0-9a-f]{3,6})`)) : valor;
  return v.length === 4 ? `#${[...v.slice(1)].map((c) => c + c).join('')}` : v;
};
const luminancia = (color: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex(color).slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const razon = (a: string, b: string) => {
  const [x, y] = [luminancia(a), luminancia(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
const alMenos = (color: string, fondos: readonly string[], minimo: number) => {
  for (const fondo of fondos) assert.ok(razon(color, fondo) >= minimo, `${color} sobre ${fondo}: ${razon(color, fondo).toFixed(2)}`);
};

/** Los fondos claros donde viven los controles: tarjeta, casilla, página y pista del selector segmentado. */
const FONDOS = ['#ffffff', '#f3f3ef', '#eeeeea', '#e2e2dc'];

test('D118: el borde de control se distingue de todos los fondos claros', () => {
  alMenos('var(--borde-control)', FONDOS, 3);
});

test('D118: la opción no elegida de un selector segmentado se lee sobre su pista', () => {
  alMenos(buscar(/\n\.segmento-boton \{[^}]*?[; ]color: ([^;]+);/), [buscar(/\n\.segmentos \{[^}]*background: ([^;]+);/)], 4.5);
});

test('D118: selectores, chips e interruptores apagados usan el borde de control', () => {
  for (const regla of [
    /\n\.segmentos \{[^}]*box-shadow: inset 0 0 0 1px ([^;]+);/,
    /\n\.chip-filtro \{[^}]*border: 1px solid ([^;]+);/,
    /\n\.pref-letra \{[^}]*?border: 1px solid ([^;]+);/,
    /\n\.envio-casilla select \{[^}]*border: 1px solid ([^;]+);/,
    /\n\.panel-ia-control select \{[^}]*border: 1px solid ([^;]+);/,
    /\n\.ag-campo select \{[^}]*border: 1px solid ([^;]+);/,
    /\n\.ag-tiempo input \{[^}]*border: 1px solid ([^;]+);/,
    /\n\.fd-chip \{[^}]*border-color: ([^;]+);/,
    /\n\.switch \{[^}]*background: ([^;]+);/,
  ]) assert.equal(buscar(regla), 'var(--borde-control)', String(regla));
});

test('D118: la opción elegida de un selector segmentado se marca con un aro índigo, no solo con fondo blanco', () => {
  for (const regla of [/\n\.segmento-boton\[aria-current='true'\] \{[^}]*box-shadow: 0 0 0 1px ([^,;]+)/, /\n\.segmento-boton\[aria-pressed='true'\] \{[^}]*box-shadow: 0 0 0 1px ([^,;]+)/, /\n\.pref-volumen\[aria-checked='true'\] \{[^}]*box-shadow: 0 0 0 1px ([^,;]+)/]) {
    alMenos(buscar(regla), [buscar(/\n\.segmentos \{[^}]*background: ([^;]+);/)], 3);
  }
});

test('D118: sobre los banners, el chip de fecha lleva un borde blanco fuerte (el velo del contador no alcanzaba 3:1)', () => {
  for (const banda of ['mb-banda', 'fx-banda']) {
    const alfa = Number(buscar(new RegExp(`\\n\\.${banda} \\.fd-chip \\{ border-color: rgba\\(255, 255, 255, ([0-9.]+)\\); \\}`)));
    assert.ok(alfa >= 0.6, `${banda}: ${alfa}`);
  }
});

test('D118: la etiqueta "Requiere Supervisor" junto al interruptor se lee (4,5:1)', () => {
  alMenos(buscar(/\n\.chip-requiere \{[^}]*?[; ]color: ([^;]+);/), [buscar(/\n\.chip-requiere \{[^}]*background: ([^;]+);/)], 4.5);
});

test('D119: los campos de usuario y contraseña del login usan el borde de control', () => {
  assert.equal(buscar(/\n\.campo input \{[^}]*border: 1px solid ([^;]+);/), 'var(--borde-control)');
});

/** `color-mix(in srgb, a p%, negro)` */
const oscurecer = (color: string, parte: number) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex(color).slice(i, i + 2), 16) * parte).toString(16).padStart(2, '0')).join('')}`;

test('D119: el nombre del sector en las listas de Inicio se lee sobre blanco y sobre el hover (4,5:1)', () => {
  const parte = Number(buscar(/\n\.fila-sector \{[^}]*color: color-mix\(in srgb, var\(--tono, var\(--texto-suave\)\) ([0-9]+)%, #000\)/)) / 100;
  const tonos = [...css.matchAll(/\n\.sector-[a-z-]+ \{ --tono: (#[0-9a-f]{6});/g)].map((m) => m[1]!);
  assert.equal(tonos.length, 5);
  for (const tono of [...tonos, hex('var(--texto-suave)')]) alMenos(oscurecer(tono, parte), FONDOS, 4.5);
});

test('D119: la etiqueta de un hallazgo ("Alertas del mes") se lee sobre todos sus matices (4,5:1)', () => {
  const fondos = [...css.matchAll(/\n\.hallazgo\[data-matiz='[a-z]+'\] \{ --hz-fondo: (#[0-9a-f]{6});/g)].map((m) => m[1]!);
  assert.equal(fondos.length, 7);
  alMenos(buscar(/\n\.hallazgo-etiqueta \{ color: ([^;]+);/), [...fondos, '#ffffff'], 4.5);
});
