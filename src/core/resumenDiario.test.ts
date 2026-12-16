import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cargarCartera } from '../ui/datos/cargarCartera.ts';
import { CONFIGS_PREDETERMINADAS } from './agentes.ts';
import { casosDeCobranza, esAvisoAlAnalista } from './cobranzaPreventiva.ts';
import { textoResumenDiario } from './resumenDiario.ts';
import { accionesDeHoy, redactarResumenCarteraDemo } from './resumenCartera.ts';

const config = { ...CONFIGS_PREDETERMINADAS.cobranza, activo: true };

test('el resumen diario lista exactamente "Acciones de hoy": mismos comercios, mismo texto, mismo orden', async () => {
  const informe = await cargarCartera();
  const acciones = accionesDeHoy(informe);
  assert.deepEqual(acciones, redactarResumenCarteraDemo(informe).acciones);
  const { asunto, cuerpo } = textoResumenDiario({ acciones, avisosAlAnalista: [], fecha: informe.fechaCorte });
  assert.equal(asunto, 'Acciones al 13 dic 2026');
  const posiciones = acciones.map((a) => {
    assert.ok(cuerpo.includes(a.nombre) && cuerpo.includes(a.texto), a.clienteId);
    return cuerpo.indexOf(a.texto);
  });
  assert.deepEqual([...posiciones].sort((x, y) => x - y), posiciones);
});

test('sin acciones dice que no hay nada pendiente, con la fecha concreta', () => {
  const { cuerpo } = textoResumenDiario({ acciones: [], avisosAlAnalista: [], fecha: '2026-12-13' });
  assert.ok(cuerpo.includes('Nada pendiente al 13 dic 2026.'));
});

test('el correo sale afuera: dice la fecha de los datos y nunca "de hoy" (D123)', () => {
  const { asunto, cuerpo } = textoResumenDiario({ acciones: [], avisosAlAnalista: [], fecha: '2026-12-05' });
  assert.equal(asunto, 'Acciones al 5 dic 2026');
  assert.ok(!/de hoy|por hoy/.test(`${asunto} ${cuerpo}`));
});

test('los avisos de cobranza al analista van aparte, con el texto de la tarea interna', async () => {
  const informe = await cargarCartera();
  const avisos = casosDeCobranza(informe, config).filter(esAvisoAlAnalista);
  assert.equal(avisos.length, 3);
  const { cuerpo } = textoResumenDiario({ acciones: accionesDeHoy(informe), avisosAlAnalista: avisos, fecha: informe.fechaCorte });
  assert.match(cuerpo, /Cobranza: toca contacto directo/);
  for (const a of avisos) assert.ok(cuerpo.includes(a.nombre));
});
