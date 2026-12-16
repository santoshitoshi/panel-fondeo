// D112: fondo general de la app (imagen ampliada, burbujas quietas y marca de agua; D113 quita la grilla). Los valores salen de los archivos reales.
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

test('D113: la marca de agua se reconoce sin competir con el contenido (14 a 16 %)', () => {
  const opacidad = Number(css.match(/\.fg-marca\s*\{[^}]*opacity:\s*([\d.]+)/)?.[1]);
  assert.ok(opacidad >= 0.14 && opacidad <= 0.16, String(opacidad));
  assert.match(css, /\.fg-marca\s*\{[^}]*logo-b2b-marca-agua\.png/);
});

test('D113: en la marca de agua solo las B tienen color; el "2", los huecos y el exterior son transparentes', async () => {
  const { data, info } = await sharp(readFileSync(new URL('../../public/fondos/logo-b2b-marca-agua.png', import.meta.url))).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const alfa = (x: number, y: number) => data[(y * info.width + x) * 4 + 3];
  assert.equal(alfa(info.width - 1, 0), 0, 'exterior');
  assert.equal(alfa(130, 95), 0, 'hueco de la B');
  assert.equal(alfa(330, 190), 0, 'trazo del 2');
  assert.equal(alfa(20, 150), 255, 'B');
  for (let p = 0; p < data.length; p += 4) if (data[p + 3] === 255) assert.ok((data[p + 2] ?? 0) > 180, `píxel oscuro o blanco en ${p / 4}`);
});

test('D113: no queda grilla en el fondo general', () => {
  assert.doesNotMatch(css, /\.fg-grilla/);
  assert.doesNotMatch(leer('../ui/componentes/FondoGeneral.tsx'), /fg-grilla/);
});

test('D113: la foto de la barra lateral sale sin las líneas de la grilla', async () => {
  const { data, info } = await sharp(readFileSync(new URL('../../public/fondos/barra.webp', import.meta.url))).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const luz = (x: number, y: number) => data[(y * info.width + x) * 3 + 1] ?? 0;
  // Cuánto sobresale cada columna de la grilla sobre sus vecinas, en el tramo donde estaba dibujada.
  for (const x of [59, 119, 179, 239, 300, 360]) {
    let marcados = 0;
    for (let y = 620; y < 1720; y++) {
      const d = luz(x, y) - (luz(x - 4, y) + luz(x + 4, y)) / 2;
      if (d > 3 && d < 40) marcados++;
    }
    assert.ok(marcados / 1100 < 0.2, `columna ${x}: ${(marcados / 1100).toFixed(2)}`);
  }
});

test('D112: el panel y el login usan la misma capa', () => {
  for (const ruta of ['./(panel)/layout.tsx', './login/page.tsx']) assert.match(leer(ruta), /<FondoGeneral \/>/, ruta);
});

test('D112: la pastilla suelta sobre el fondo tiene base sólida (el gris suave no cumple AA sobre la cinta)', () => {
  assert.match(css, /\.contenido \.herramientas-vista \.boton-fantasma, \.contenido \.encabezado-sectores \.pastilla \{ background: var\(--superficie\); \}/);
});

test('D114: el banner de Inicio y Agentes sale sin las líneas de la grilla', async () => {
  const { data, info } = await sharp(readFileSync(new URL('../../public/fondos/banner.webp', import.meta.url))).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const luz = (x: number, y: number) => data[(y * info.width + x) * 3 + 1] ?? 0;
  const sobresale = (d: number) => d > 1.5 && d < 40;
  for (const x of [1195, 1264, 1333, 1403, 1472, 1541, 1610, 1680, 1749, 1819, 1888, 1957, 2027]) {
    let marcados = 0;
    for (let y = 0; y < info.height; y++) if (sobresale(luz(x, y) - (luz(x - 4, y) + luz(x + 4, y)) / 2)) marcados++;
    assert.ok(marcados / info.height < 0.2, `columna ${x}: ${(marcados / info.height).toFixed(2)}`);
  }
  for (const y of [29, 100]) {
    let marcados = 0;
    for (let x = 1200; x < 1700; x++) if (sobresale(luz(x, y) - (luz(x, y - 4) + luz(x, y + 4)) / 2)) marcados++;
    assert.ok(marcados / 500 < 0.2, `fila ${y}: ${(marcados / 500).toFixed(2)}`);
  }
});

test('D115: en el login la marca deja aire contra el borde derecho', () => {
  assert.match(css, /\.login \.fg-marca \{ right: 5vw; width: min\(660px, calc\(50vw - 19rem\)\); \}/);
});
