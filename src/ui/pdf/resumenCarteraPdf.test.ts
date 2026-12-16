import { formatearFechaLarga } from '../../core/formato.ts';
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
  for (const frase of ['RESUMEN DE LA CARTERA', 'Análisis de demostración', 'diciembre 2026', 'Principales riesgos', 'Acciones al 13 dic 2026', 'A 30 días', 'A 60 días', 'A 90 días', 'no una garantía']) {
    assert.ok(texto.includes(frase), `falta "${frase}"`);
  }
  for (const a of resumen.acciones) assert.ok(texto.includes(a.nombre), `falta ${a.nombre}`);
});

test('nombreArchivoResumenCartera: lleva el corte', () => {
  assert.equal(nombreArchivoResumenCartera('2026-12-13'), 'resumen-cartera-2026-12-13.pdf');
});

test('el PDF sale afuera: las acciones llevan la fecha concreta, nunca "de hoy" (D123)', async () => {
  for (const fecha of ['2026-12-05', '2026-12-13']) {
    const pdf = textoDelPdf(await generarResumenCarteraPdf(await resumirCartera(await cargarCartera(fecha)), { comprimir: false }));
    assert.ok(pdf.includes(`Acciones al ${formatearFechaLarga(fecha)}`));
    assert.ok(!pdf.includes('Acciones de hoy'));
  }
});

test('D93: el encabezado lleva el logo B2B', async () => {
  const pdf = await generarResumenCarteraPdf(await resumirCartera(await cargarCartera()), { comprimir: false });
  assert.match(Buffer.from(pdf).toString('latin1'), /\/Subtype \/Image/);
});
