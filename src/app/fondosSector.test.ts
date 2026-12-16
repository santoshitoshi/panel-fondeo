// D94: cada sector tiene su foto en la tarjeta y en el encabezado, y la capa oscura bajo el texto blanco cumple AA
// aunque la foto fuera blanca. Los valores salen del CSS real.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const css = readFileSync(new URL('./globals.css', import.meta.url), 'utf8');
// D98: Comercio y servicios usa las fotos de minorista.
const SECTORES = [['agropecuario', 'agropecuario'], ['gastronomia', 'gastronomia'], ['comercio-y-servicios', 'minorista'], ['salud', 'salud'], ['turismo', 'turismo']] as const;

test('D94: cada sector usa sus dos WebP y los archivos existen', () => {
  for (const [s, foto] of SECTORES) {
    for (const archivo of [`sector-${foto}.webp`, `sector-${foto}-tarjeta.webp`]) {
      assert.match(css, new RegExp(`\\.fx-foto\\.sector-${s}\\b[^}]*${archivo}`), archivo);
      assert.ok(existsSync(new URL(`../../public/fondos/${archivo}`, import.meta.url)), archivo);
    }
  }
});

test('D94: el texto blanco sobre la capa cumple 4,5:1 aunque detrás haya blanco', () => {
  const m = css.match(/--fx-velo:\s*rgba\(([^)]*)\)/);
  assert.ok(m, 'falta --fx-velo');
  const [r, g, b, a] = m[1]!.split(',').map(Number) as [number, number, number, number];
  const [x, y, z] = [r, g, b].map((v) => (v * a + 255 * (1 - a)) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  const contraste = 1.05 / (0.2126 * x + 0.7152 * y + 0.0722 * z + 0.05);
  assert.ok(contraste >= 4.5, contraste.toFixed(2));
});
