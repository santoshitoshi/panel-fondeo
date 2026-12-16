// D105: banda verde común en los agentes encendidos, gris en los apagados, y tres KPI en ámbar, verde y violeta. Los colores salen del CSS real.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('./globals.css', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const panel = readFileSync(new URL('../ui/componentes/PanelAgentes.tsx', import.meta.url), 'utf8');

/** El cuerpo de la primera regla cuyo selector empieza así. */
const regla = (selector: string) => {
  const linea = css.split('\n').find((l) => l.startsWith(selector));
  assert.ok(linea, `falta la regla ${selector}`);
  return linea;
};
/** Un color de la regla, resolviendo `var(--x)` contra su declaración. */
const color = (selector: string, propiedad: string): string => {
  const m = regla(selector).match(new RegExp(`(?<![-\\w])${propiedad}:\\s*(#[0-9a-f]{6}|#fff|var\\((--[\\w-]+)\\))`));
  assert.ok(m, `falta ${propiedad} en ${selector}`);
  if (m[2] === undefined) return m[1] === '#fff' ? '#ffffff' : m[1]!;
  const declarado = css.match(new RegExp(`${m[2]}:\\s*(#[0-9a-f]{6})`));
  assert.ok(declarado, `falta declarar ${m[2]}`);
  return declarado[1]!;
};
const luminancia = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a: string, b: string) => {
  const [alto, bajo] = [luminancia(a), luminancia(b)].sort((x, y) => y - x) as [number, number];
  return (alto + 0.05) / (bajo + 0.05);
};
const aa = (texto: string, fondo: string) => assert.ok(contraste(texto, fondo) >= 4.5, `${texto} sobre ${fondo}: ${contraste(texto, fondo).toFixed(2)}`);

const ENCENDIDA = '.ag-tarjeta:not([data-apagado]) .ag-cinta';

test('D105: los agentes encendidos comparten una banda verde y el texto blanco cumple AA', () => {
  const verde = color(ENCENDIDA, 'background');
  assert.equal(verde, color('.ag-resumen .kb-verde .kb-banda', 'background'), 'el mismo verde que "Agentes activos"');
  aa('#ffffff', verde);
  aa(color(`${ENCENDIDA} .ag-icono`, 'color'), '#ffffff');
});

test('D105: el agente apagado conserva la banda gris', () => {
  const gris = color('.ag-tarjeta[data-apagado] {', '--ag-banda');
  assert.equal(gris, '#5f5f59');
  aa('#ffffff', gris);
});

test('D105: "Pendientes de aprobación" va en ámbar con texto e ícono oscuros', () => {
  assert.match(panel, /tono="ambar"[^\n]*etiqueta="Pendientes de aprobación"/);
  const fondo = color('.ag-resumen .kb-ambar .kb-banda', 'background');
  const tinta = color('.ag-resumen .kb-ambar .kb-banda', 'color');
  assert.ok(contraste('#ffffff', fondo) < 4.5, 'con blanco no llegaría: por eso va oscuro');
  aa(tinta, fondo);
  aa(color('.kb-ambar {', '--kb-tinta'), '#ffffff');
});

test('D105: "Agentes activos" en verde y "Agentes ejecutados" en violeta, ambas con texto blanco AA', () => {
  assert.match(panel, /tono="verde"[^\n]*etiqueta="Agentes activos"/);
  assert.match(panel, /tono="violeta"[^\n]*etiqueta="Agentes ejecutados"/);
  aa('#ffffff', color('.ag-resumen .kb-verde .kb-banda', 'background'));
  aa('#ffffff', color('.kb-violeta {', '--kb-tinta'));
});

test('D105: el cambio de color tiene transición de 200 ms y se apaga con prefers-reduced-motion', () => {
  assert.match(regla('.ag-cinta {'), /transition: background-color 200ms/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{ \.ag-tarjeta, \.ag-cinta, \.ag-icono[^{]*\{ transition: none; \} \}/);
});
