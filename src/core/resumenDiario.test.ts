import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cargarCartera } from '../ui/datos/cargarCartera.ts';
import { CONFIGS_PREDETERMINADAS } from './agentes.ts';
import { casosDeCobranza, esAvisoAlCliente } from './cobranzaPreventiva.ts';
import { textoSinAcciones } from './cobranza.ts';
import { textoResumenDiario } from './resumenDiario.ts';
import { accionesDeHoy, redactarResumenCarteraDemo } from './resumenCartera.ts';

const config = { ...CONFIGS_PREDETERMINADAS.cobranza, activo: true };

test('el resumen diario lista exactamente "Acciones de hoy": mismos comercios, mismo texto, mismo orden', async () => {
  const informe = await cargarCartera();
  const acciones = accionesDeHoy(informe);
  assert.deepEqual(acciones, redactarResumenCarteraDemo(informe).acciones);
  const { asunto, cuerpo } = textoResumenDiario({ acciones, avisosAlAnalista: [], fecha: informe.fechaCorte, momento: 'hoy' });
  assert.equal(asunto, 'Acciones de hoy · 13 dic 2026');
  const posiciones = acciones.map((a) => {
    assert.ok(cuerpo.includes(a.nombre) && cuerpo.includes(a.texto), a.clienteId);
    return cuerpo.indexOf(a.texto);
  });
  assert.deepEqual([...posiciones].sort((x, y) => x - y), posiciones);
});

test('sin acciones dice que no hay nada pendiente, con la misma frase que la pantalla', () => {
  const { cuerpo } = textoResumenDiario({ acciones: [], avisosAlAnalista: [], fecha: '2026-12-13', momento: 'hoy' });
  assert.ok(cuerpo.includes(textoSinAcciones('hoy')));
});

test('en otra fecha de los datos el título dice "al 5 dic", como la pantalla (D83)', () => {
  const { asunto } = textoResumenDiario({ acciones: [], avisosAlAnalista: [], fecha: '2026-12-05', momento: 'al 5 dic' });
  assert.equal(asunto, 'Acciones al 5 dic · 5 dic 2026');
});

test('los avisos de cobranza al analista van aparte, con el texto de la tarea interna', async () => {
  const informe = await cargarCartera();
  const avisos = casosDeCobranza(informe, config).filter((c) => !esAvisoAlCliente(c));
  assert.equal(avisos.length, 3);
  const { cuerpo } = textoResumenDiario({ acciones: accionesDeHoy(informe), avisosAlAnalista: avisos, fecha: informe.fechaCorte, momento: 'hoy' });
  assert.match(cuerpo, /Cobranza: toca contacto directo/);
  for (const a of avisos) assert.ok(cuerpo.includes(a.nombre));
});
