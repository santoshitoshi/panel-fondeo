// D104: banda sólida de cada agente, sin repetir colores de estado ni el de cripto. Los colores salen del CSS real.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AGENTES } from '../core/agentes.ts';

const css = readFileSync(new URL('./globals.css', import.meta.url), 'utf8');

/** El color declarado en la primera regla cuyo selector empieza así. */
const enRegla = (selector: string, propiedad: string) => {
  const regla = css.split('\n').find((l) => l.startsWith(selector));
  const m = regla?.match(new RegExp(propiedad + ':\\s*(#[0-9a-f]{6})'));
  assert.ok(m, `falta ${propiedad} en ${selector}`);
  return m[1]!;
};
const luminancia = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const blancoSobre = (hex: string) => 1.05 / (luminancia(hex) + 0.05);

const bandas = () => AGENTES.map((a) => enRegla(`.ag-tarjeta[data-agente='${a}']`, '--ag-banda'));

test('D104: el título blanco cumple AA sobre la banda de cada agente y sobre la gris de apagado', () => {
  for (const color of [...bandas(), enRegla('.ag-tarjeta[data-apagado]', '--ag-banda')]) assert.ok(blancoSobre(color) >= 4.5, `${color}: ${blancoSobre(color).toFixed(2)}`);
});

test('D104: cada agente tiene un color propio, distinto de los estados y de cripto', () => {
  assert.equal(new Set(bandas()).size, AGENTES.length);
  const reservados = ['--riesgo', '--atencion', '--ok', '--c-cripto'].map((v) => enRegla('  ' + v + ':', v));
  for (const color of bandas()) assert.ok(!reservados.includes(color), color);
});
