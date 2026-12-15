import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ItemBandeja } from './bandeja.ts';
import { CONFIG_PREDETERMINADA, agregarEnviado, type Guardado } from './envios.ts';
import { clientesConEnvioDelDia, planearEnvios, unificarPorClienteYDia } from './mensajesDelDia.ts';

const mensual = (clienteId: string, canal: 'email' | 'whatsapp' = 'email'): ItemBandeja => ({
  id: `informe_cliente:${clienteId}:2026-11-${canal}`, agente: 'informe_cliente', clienteId, fecha: '2026-12-13', canal,
  partes: ['informe_mensual'], mes: '2026-11', titulo: clienteId, resumen: 'Informe de noviembre 2026', estado: 'pendiente',
});
const cobro = (clienteId: string, parte: 'recordatorio' | 'amable' | 'firme' = 'recordatorio', canal: 'email' | 'whatsapp' = 'email'): ItemBandeja => ({
  id: `cobranza:${clienteId}:2026-12-13`, agente: 'cobranza', clienteId, fecha: '2026-12-13', canal,
  partes: [parte], mes: null, titulo: clienteId, resumen: 'Recordatorio de cuota', estado: 'pendiente',
});
const prestamista: ItemBandeja = {
  id: 'informe_prestamista:2026-12-13', agente: 'informe_prestamista', clienteId: null, fecha: '2026-12-13', canal: 'email',
  partes: ['informe_prestamista'], mes: null, titulo: 'Prestamista', resumen: 'Resumen de diciembre 2026', estado: 'pendiente',
};

test('si coinciden el informe mensual y la cobranza de un cliente, queda UN mensaje con las dos partes', () => {
  const m = unificarPorClienteYDia([mensual('c-a'), cobro('c-a', 'amable'), cobro('c-b')]);
  assert.equal(m.length, 2);
  const a = m.find((x) => x.clienteId === 'c-a')!;
  assert.deepEqual(a.partes, ['informe_mensual', 'amable']);
  assert.deepEqual(a.agentes, ['informe_cliente', 'cobranza']);
  assert.deepEqual(a.origenes, ['informe_cliente:c-a:2026-11-email', 'cobranza:c-a:2026-12-13']);
  assert.equal(a.mes, '2026-11');
  assert.equal(m.find((x) => x.clienteId === 'c-b')!.partes.length, 1);
});

test('el canal del mensaje combinado es el del informe mensual (el que eligió el comercio)', () => {
  const [m] = unificarPorClienteYDia([cobro('c-a', 'recordatorio', 'email'), mensual('c-a', 'whatsapp')]);
  assert.equal(m!.canal, 'whatsapp');
});

test('un cliente en días distintos son mensajes distintos; lo resuelto y lo que no es de un cliente no se mezcla', () => {
  const otroDia = { ...cobro('c-a'), id: 'x', fecha: '2026-12-14' };
  assert.equal(unificarPorClienteYDia([mensual('c-a'), otroDia]).length, 2);
  assert.equal(unificarPorClienteYDia([prestamista, { ...cobro('c-a'), estado: 'aprobado' }]).length, 0);
});

test('máximo un mensaje por cliente y día, con cualquier combinación de agentes', () => {
  const todos = ['c-a', 'c-b', 'c-c'].flatMap((c) => [mensual(c), cobro(c, 'firme')]);
  const m = unificarPorClienteYDia(todos);
  const claves = m.map((x) => `${x.clienteId}|${x.fecha}`);
  assert.equal(new Set(claves).size, claves.length);
});

test('clientesConEnvioDelDia: lo enviado ese día por el informe mensual o aprobado en la bandeja', () => {
  const g: Guardado = agregarEnviado({ config: CONFIG_PREDETERMINADA, historial: [] }, { mes: '2026-11', canal: 'email', destinatario: 'a@b.example', fecha: '2026-12-13' }, '2026-11-email');
  const viejo: Guardado = agregarEnviado({ config: CONFIG_PREDETERMINADA, historial: [] }, { mes: '2026-10', canal: 'email', destinatario: 'a@b.example', fecha: '2026-11-02' }, '2026-10-email');
  const s = clientesConEnvioDelDia({ 'c-a': g, 'c-v': viejo }, [{ ...cobro('c-b'), estado: 'aprobado' }, { ...cobro('c-c') }, { ...cobro('c-d'), estado: 'aprobado', fecha: '2026-12-01' }], '2026-12-13');
  assert.deepEqual([...s].sort(), ['c-a', 'c-b']);
});

test('planearEnvios: lo nuevo se agrega, lo repetido no (idempotente) y lo de un cliente que ya recibió ese día se pospone', () => {
  const existentes = [cobro('c-a')];
  const r = planearEnvios([cobro('c-a'), cobro('c-b'), cobro('c-c'), prestamista], existentes, new Set(['c-c']));
  assert.deepEqual(r.agregar.map((i) => i.id), ['cobranza:c-b:2026-12-13', 'informe_prestamista:2026-12-13']);
  assert.deepEqual(r.repetidos.map((i) => i.clienteId), ['c-a']);
  assert.deepEqual(r.pospuestos.map((i) => i.clienteId), ['c-c']);
  // Una segunda corrida con lo ya agregado no agrega nada.
  const otra = planearEnvios([cobro('c-b'), prestamista], [...existentes, ...r.agregar], new Set(['c-c']));
  assert.equal(otra.agregar.length, 0);
});
