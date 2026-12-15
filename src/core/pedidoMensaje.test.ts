import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ItemBandeja } from './bandeja.ts';
import { unificarPorClienteYDia } from './mensajesDelDia.ts';
import { leerCanales, leerPedidos, MAX_PEDIDOS, pedidoDeMensaje, type PedidoMensaje } from './pedidoMensaje.ts';

const ok: PedidoMensaje = { origenes: ['cobranza:c-a:2026-12-13'], clienteId: 'c-a', fecha: '2026-12-13', canal: 'email', partes: ['amable'], mes: null };
const prestamista: PedidoMensaje = { origenes: ['informe_prestamista:2026-12-13'], clienteId: null, fecha: '2026-12-13', canal: 'email', partes: ['informe_prestamista'], mes: null };

test('un pedido válido pasa tal cual (cliente, combinado y prestamista)', () => {
  const combinado: PedidoMensaje = { ...ok, partes: ['informe_mensual', 'recordatorio'], mes: '2026-11' };
  assert.deepEqual(leerPedidos([ok, combinado, prestamista]), [ok, combinado, prestamista]);
});

test('lo que no es una lista, una lista vacía o demasiado larga se rechaza entero', () => {
  for (const malo of [null, undefined, 'x', {}, 7]) assert.equal(leerPedidos(malo), null);
  assert.equal(leerPedidos([]), null);
  assert.equal(leerPedidos(Array.from({ length: MAX_PEDIDOS + 1 }, () => ok)), null);
});

test('un solo pedido inválido rechaza todo el lote: no se envía "lo que sí sirve"', () => {
  const malos: unknown[] = [
    null, 'x', { ...ok, fecha: '2026-02-30' }, { ...ok, fecha: 'ayer' }, { ...ok, canal: 'sms' }, { ...ok, origenes: [] }, { ...ok, origenes: [3] },
    { ...ok, partes: [] }, { ...ok, partes: ['inventada'] }, { ...ok, partes: ['amable', 'firme'] },
    { ...ok, partes: ['informe_mensual'], mes: null }, { ...ok, partes: ['informe_mensual'], mes: '2026-13' },
    { ...ok, partes: ['informe_prestamista'] }, // un comercio no recibe el informe del prestamista
    { ...prestamista, partes: ['amable'] }, { ...prestamista, clienteId: 'c-a' }, { ...ok, clienteId: 7 }, { ...ok, clienteId: '' },
  ];
  for (const m of malos) assert.equal(leerPedidos([ok, m]), null, JSON.stringify(m));
});

test('el pedido se arma con los campos permitidos y nada más: lo que sobra se descarta', () => {
  const [p] = leerPedidos([{ ...ok, alertas: ['x'], estado: 'riesgo', saldo: 1 }])!;
  assert.deepEqual(Object.keys(p!).sort(), ['canal', 'clienteId', 'fecha', 'mes', 'origenes', 'partes']);
});

test('pedidoDeMensaje: un mensaje del día unificado es un pedido válido', () => {
  const base: ItemBandeja = { id: 'a', agente: 'informe_cliente', clienteId: 'c-a', fecha: '2026-12-13', canal: 'whatsapp', partes: ['informe_mensual'], mes: '2026-11', titulo: 'A', resumen: 'r', estado: 'pendiente' };
  const [m] = unificarPorClienteYDia([base, { ...base, id: 'b', agente: 'cobranza', partes: ['firme'], mes: null, canal: 'email' }]);
  const pedido = pedidoDeMensaje(m!);
  assert.deepEqual(leerPedidos([pedido]), [pedido]);
  assert.deepEqual(pedido.partes, ['informe_mensual', 'firme']);
  assert.equal(pedido.canal, 'whatsapp');
});

test('leerCanales: solo comercios con un canal válido; lo demás se ignora y nunca lanza', () => {
  assert.deepEqual(leerCanales({ 'c-a': 'email', 'c-b': 'whatsapp', 'c-c': 'sms', 'c-d': 3 }), { 'c-a': 'email', 'c-b': 'whatsapp' });
  for (const malo of [null, undefined, 'x', 3, []]) assert.deepEqual(leerCanales(malo), {});
  const muchos = Object.fromEntries(Array.from({ length: MAX_PEDIDOS + 50 }, (_, i) => [`c-${i}`, 'email']));
  assert.equal(Object.keys(leerCanales(muchos)).length, MAX_PEDIDOS);
});
