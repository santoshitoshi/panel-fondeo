// D117: el panel de Preferencias cumple contraste AA. Los colores salen del CSS real.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('./globals.css', import.meta.url), 'utf8');

const buscar = (patron: RegExp): string => {
  const m = css.match(patron);
  assert.ok(m, `falta ${patron}`);
  return m[1]!;
};
/** Acepta un color hex o `var(--nombre)` definido en `:root`. */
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

test('D117: las opciones de volumen no elegidas se leen sobre el fondo del selector (4,5:1)', () => {
  const texto = buscar(/\n\.pref-volumen \{[^}]*?[; ]color: ([^;]+);/);
  const fondo = buscar(/\n\.segmentos \{[^}]*background: ([^;]+);/);
  assert.ok(razon(texto, fondo) >= 4.5, `${texto} sobre ${fondo}: ${razon(texto, fondo).toFixed(2)}`);
});

test('D117: el interruptor de sonidos apagado se distingue de la tarjeta (4,5:1)', () => {
  const pista = buscar(/\n\.pref-sonidos \.switch:not\(:checked\) \{ background: ([^;]+);/);
  const tarjeta = buscar(/--superficie: (#[0-9a-f]{3,6})/);
  assert.ok(razon(pista, tarjeta) >= 4.5, `${pista} sobre ${tarjeta}: ${razon(pista, tarjeta).toFixed(2)}`);
});
