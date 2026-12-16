// D130: contrato de la vista en celular (hasta 820 px). Los valores salen del CSS real.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), 'utf8');
const css = leer('./globals.css');
/** Todo lo que está después del encabezado de la sección de celular. */
const movil = css.slice(css.indexOf('/* ---------- Celular (D130)'));

test('D130: la barra superior y el cajón no existen en escritorio', () => {
  assert.match(movil, /\.nm-barra, \.nm-cajon \{ display: none; \}/);
  assert.match(movil, /\.app > \.bl-barra \{ display: none; \}/);
});

test('D130: el cajón entra en 250 ms y con reducir movimiento no se anima', () => {
  assert.match(movil, /\.nm-cajon\[open\] \{[^}]*250ms/);
  assert.match(movil, /prefers-reduced-motion: reduce\) \{\s*\.nm-cajon[^{]*\{[^}]*transition: none/);
});

test('D130: la marca de agua se oculta solo dentro del panel, así el login queda como estaba', () => {
  assert.match(movil, /\.contenido \.fg-marca \{ display: none; \}/);
  assert.doesNotMatch(movil, /(?<!\.contenido )\.fg-marca|\.login(?! \.campo input)/);
});

test('D130: las KPI van de a dos y su etiqueta no baja de 13 px (0,8667 rem)', () => {
  assert.match(movil, /\.kpis-sector\.kpis-cartera[^{]*\{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  for (const [, tamano] of movil.matchAll(/\.kb-banda[^{]*\{[^}]*font-size:\s*([\d.]+)rem/g)) assert.ok(Number(tamano) >= 0.8667, tamano);
});

test('D130: el área segura se pide solo en el panel', () => {
  assert.match(leer('./(panel)/layout.tsx'), /viewportFit: 'cover'/);
  assert.doesNotMatch(leer('./layout.tsx'), /viewportFit/);
  for (const lado of ['top', 'bottom', 'left', 'right']) assert.match(movil, new RegExp(`env\\(safe-area-inset-${lado}\\)`), lado);
});

test('D132: todas las pantallas del panel usan el mismo margen lateral', () => {
  assert.match(movil, /\.pagina, \.pagina-inicio, \.pagina-sector, \.pagina-agentes, \.pf-pagina, \.fd-banda-marco \{ padding-inline: 1\.0667rem; \}/);
});

test('D132: la barra superior deja margen a los dos lados además del área segura', () => {
  const barra = movil.match(/\.nm-barra \{[^}]*\}/g)?.join('') ?? '';
  for (const lado of ['left', 'right']) assert.ok(barra.includes(`calc(1.0667rem + env(safe-area-inset-${lado}))`), lado);
});

test('D132: en el iPhone los campos del login miden 16 px, así Safari no deja la pantalla acercada al entrar', () => {
  assert.match(movil, /@supports \(-webkit-touch-callout: none\) \{\s*\.login \.campo input \{ font-size: max\(16px, 1rem\); \}/);
});
