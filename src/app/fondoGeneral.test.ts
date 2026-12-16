// D112: fondo general de la app (imagen ampliada, grilla, burbujas quietas y marca de agua). Los valores salen de los archivos reales.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import sharp from 'sharp';

const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), 'utf8');
const css = leer('./globals.css');
const reglas = [...css.matchAll(/([^{}]*\.fg-[^{}]*)\{([^{}]*)\}/g)].map((m) => `${m[1]}{${m[2]}}`);

test('D112: el fondo mide 2560 px de ancho y pesa menos de 300 KB', async () => {
  const ruta = new URL('../../public/fondos/fondo-general.webp', import.meta.url);
  assert.ok(statSync(ruta).size < 300_000, String(statSync(ruta).size));
  const { width, height } = await sharp(readFileSync(ruta)).metadata();
  assert.deepEqual([width, height], [2560, 1440]);
});

test('D112: la capa de fondo es fija, no se puede tocar ni seleccionar y no se mueve', () => {
  const capa = css.match(/\.fg-fondo\s*\{([^}]*)\}/)?.[1] ?? '';
  for (const regla of ['position: fixed', 'z-index: -1', 'pointer-events: none', 'user-select: none']) assert.ok(capa.includes(regla), regla);
  assert.ok(reglas.length > 0);
  for (const regla of reglas) assert.doesNotMatch(regla, /animation|transition/);
});

test('D112: la marca de agua es muy transparente (6 a 8 %)', () => {
  const opacidad = Number(css.match(/\.fg-marca\s*\{[^}]*opacity:\s*([\d.]+)/)?.[1]);
  assert.ok(opacidad >= 0.06 && opacidad <= 0.08, String(opacidad));
});

test('D112: el panel y el login usan la misma capa', () => {
  for (const ruta of ['./(panel)/layout.tsx', './login/page.tsx']) assert.match(leer(ruta), /<FondoGeneral \/>/, ruta);
});

test('D112: la pastilla suelta sobre el fondo tiene base sólida (el gris suave no cumple AA sobre la cinta)', () => {
  assert.match(css, /\.contenido \.herramientas-vista \.boton-fantasma, \.contenido \.encabezado-sectores \.pastilla \{ background: var\(--superficie\); \}/);
});
