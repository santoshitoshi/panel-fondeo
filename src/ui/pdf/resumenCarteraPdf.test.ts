import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cargarCartera, resumirCartera } from '../datos/cargarCartera.ts';
import { generarResumenCarteraPdf, nombreArchivoResumenCartera } from './resumenCarteraPdf.ts';

function textoDelPdf(pdf: Uint8Array): string {
  const crudo = Buffer.from(pdf).toString('latin1');
  return [...crudo.matchAll(/<([0-9a-f]+)>/g)].map((m) => Buffer.from(m[1]!, 'hex').toString('latin1')).join('');
}

test('el PDF del resumen de la cartera trae el titular, las acciones, la proyección y la etiqueta de demostración', async () => {
  const resumen = await resumirCartera(await cargarCartera());
  const pdf = await generarResumenCarteraPdf(resumen, { comprimir: false });
  assert.equal(Buffer.from(pdf.subarray(0, 5)).toString('latin1'), '%PDF-');
  const texto = textoDelPdf(pdf);
  for (const frase of ['RESUMEN DE LA CARTERA', 'Análisis de demostración', 'diciembre 2026', 'Principales riesgos', 'Acciones de hoy', 'A 30 días', 'A 60 días', 'A 90 días', 'no una garantía']) {
    assert.ok(texto.includes(frase), `falta "${frase}"`);
  }
  for (const a of resumen.acciones) assert.ok(texto.includes(a.nombre), `falta ${a.nombre}`);
});

test('nombreArchivoResumenCartera: lleva el corte', () => {
  assert.equal(nombreArchivoResumenCartera('2026-12-13'), 'resumen-cartera-2026-12-13.pdf');
});

test('el PDF del resumen dice "Acciones al 5 dic" cuando la fecha no es el último día cargado, y "Acciones de hoy" cuando sí (D83)', async () => {
  const resumen = await resumirCartera(await cargarCartera('2026-12-05'));
  const otraFecha = textoDelPdf(await generarResumenCarteraPdf(resumen, { comprimir: false, ultimoDia: '2026-12-13' }));
  assert.ok(otraFecha.includes('Acciones al 5 dic'));
  assert.ok(!otraFecha.includes('Acciones de hoy'));
  const hoy = textoDelPdf(await generarResumenCarteraPdf(resumen, { comprimir: false, ultimoDia: '2026-12-05' }));
  assert.ok(hoy.includes('Acciones de hoy'));
  assert.ok(!hoy.includes('Acciones al'));
});

test('D93: el encabezado lleva el logo B2B', async () => {
  const pdf = await generarResumenCarteraPdf(await resumirCartera(await cargarCartera()), { comprimir: false });
  assert.match(Buffer.from(pdf).toString('latin1'), /\/Subtype \/Image/);
});
