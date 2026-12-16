import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cargarCartera } from '../ui/datos/cargarCartera.ts';
import { itemPrestamista, textoParaPrestamista } from './informePrestamista.ts';
import { lineasDe } from './textoAprobado.ts';
import { redactarResumenCarteraDemo } from './resumenCartera.ts';

test('el correo al prestamista sale del ResumenCartera tal cual: titular, puntos, riesgos y proyecciones, sin cálculos propios', async () => {
  const resumen = redactarResumenCarteraDemo(await cargarCartera());
  const { asunto, cuerpo } = textoParaPrestamista(resumen);
  assert.equal(asunto, 'Informe de la cartera · diciembre 2026');
  assert.ok(cuerpo.includes(resumen.titular));
  for (const p of resumen.puntos) assert.ok(cuerpo.includes(p.texto), p.tema);
  for (const r of resumen.riesgos) assert.ok(cuerpo.includes(r));
  for (const p of resumen.proyecciones) assert.match(cuerpo, new RegExp(`A ${p.dias} días`));
  assert.ok(cuerpo.includes(resumen.origen.etiqueta));
  assert.match(cuerpo, /no una garantía/);
});

test('el correo trae las acciones de hoy del resumen (las mismas, con su comercio)', async () => {
  const resumen = redactarResumenCarteraDemo(await cargarCartera());
  const { cuerpo } = textoParaPrestamista(resumen);
  assert.ok(resumen.acciones.length > 0);
  for (const a of resumen.acciones) assert.ok(cuerpo.includes(a.nombre) && cuerpo.includes(a.texto), a.clienteId);
});

test('cambiar el resumen cambia el correo: no guarda una copia de los números', async () => {
  const resumen = redactarResumenCarteraDemo(await cargarCartera());
  const otro = { ...resumen, titular: 'Titular inventado para el test.' };
  assert.ok(textoParaPrestamista(otro).cuerpo.includes('Titular inventado para el test.'));
  assert.ok(!textoParaPrestamista(otro).cuerpo.includes(resumen.titular));
});

test('itemPrestamista: una fila de la bandeja para el inversor, sin comercio, con el mes del resumen', async () => {
  const resumen = redactarResumenCarteraDemo(await cargarCartera());
  assert.deepEqual(itemPrestamista(resumen), {
    id: 'informe_prestamista:2026-12-13', agente: 'informe_prestamista', clienteId: null, fecha: '2026-12-13', canal: 'email',
    partes: ['informe_prestamista'], mes: null, titulo: 'Prestamista', resumen: 'Informe de la cartera · diciembre 2026', estado: 'pendiente',
  });
});

test('con entrada y cierre de IA el correo queda marcado y los hechos no cambian', async () => {
  const resumen = redactarResumenCarteraDemo(await cargarCartera());
  const base = textoParaPrestamista(resumen);
  const texto = textoParaPrestamista({ ...resumen, entrada: 'Te compartimos el informe.', cierre: 'Quedamos a la orden.' });
  const delTipo = (t: typeof texto, origen: string) => lineasDe(t).filter((l) => l.origen === origen).map((l) => l.texto);
  assert.equal(base.conIA, undefined);
  assert.equal(texto.conIA, true);
  assert.deepEqual(delTipo(texto, 'ia'), ['Te compartimos el informe.', 'Quedamos a la orden.']);
  assert.deepEqual(delTipo(texto, 'datos'), delTipo(base, 'datos'));
});
