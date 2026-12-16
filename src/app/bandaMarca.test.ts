// D103: el banner de marca (D92) es una sola pieza que usan Inicio y Agentes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), 'utf8');
const css = leer('./globals.css');

test('D103: Inicio y Agentes arman su encabezado con BandaMarca', () => {
  for (const ruta of ['../ui/componentes/PortadaInicio.tsx', './(panel)/agentes/page.tsx']) assert.match(leer(ruta), /<BandaMarca /, ruta);
});

test('D103: los estilos del banner no dependen de la pantalla', () => {
  assert.doesNotMatch(css, /\.b2b-portada|\.ag-banda|\.portada (h1|\.chip-dato|\.fd-chip)/);
  for (const regla of [/\.mb-banda \{/, /\.mb-banda h1 \{/, /\.mb-banda \.chip-dato \{/]) assert.match(css, regla);
});
