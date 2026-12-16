// D100: bandas de color de las KPI, de las listas de Inicio y casillas tintadas del detalle. Los colores salen del CSS real.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('./globals.css', import.meta.url), 'utf8');

const TONOS = ['indigo', 'cian', 'violeta', 'azul', 'fucsia', 'rojo', 'verde', 'ambar', 'turquesa', 'pizarra'];

/** Las tres variables de un tono, leídas de la regla que declara `.kb-<tono>`. */
function tono(nombre: string) {
  const regla = css.match(new RegExp(`(?:^|\\n)[^\\n{]*\\.kb-${nombre}\\b[^\\n{]*\\{([^}]*--kb-fondo[^}]*)\\}`));
  assert.ok(regla, `falta el tono .kb-${nombre}`);
  const de = (v: string) => {
    const m = regla[1]!.match(new RegExp(`--kb-${v}:\\s*(#[0-9a-f]{6})`));
    assert.ok(m, `.kb-${nombre}: falta --kb-${v}`);
    return m[1]!;
  };
  return { fondo: de('fondo'), tinta: de('tinta'), suave: de('suave'), borde: de('borde') };
}

const luminancia = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a: string, b: string) => { const [x, y] = [luminancia(a), luminancia(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

test('D100: la tinta de cada tono cumple 4,5:1 sobre su banda, su casilla y el blanco', () => {
  for (const nombre of TONOS) {
    const t = tono(nombre);
    for (const fondo of [t.fondo, t.suave, '#ffffff']) {
      const c = contraste(t.tinta, fondo);
      assert.ok(c >= 4.5, `${nombre} ${t.tinta} sobre ${fondo}: ${c.toFixed(2)}`);
    }
  }
});

test('D100: la casilla es más clara que la banda', () => {
  for (const nombre of TONOS) {
    const t = tono(nombre);
    assert.ok(luminancia(t.suave) > luminancia(t.fondo), nombre);
  }
});

test('D100: las bandas de las listas toman sus colores de los tonos compartidos', () => {
  for (const [cinta, nombre] of [['lista', 'rojo'], ['ok', 'verde'], ['azul', 'azul'], ['indigo', 'indigo']] as const) {
    assert.match(css, new RegExp(`\\.kb-${nombre}\\b[^{\\n]*\\.cinta-${cinta}\\b[^{\\n]*\\{`), cinta);
  }
});
