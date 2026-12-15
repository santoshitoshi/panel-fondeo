import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agregarItem, itemsDeGuardados, leerBandeja, pendientesDeBandeja, resolverItem, type ItemBandeja } from './bandeja.ts';
import { CONFIG_PREDETERMINADA, agregarEnviado, agregarPendiente, type Guardado } from './envios.ts';

const item: ItemBandeja = {
  id: 'cobranza:c-lavadero-3:2026-12-13', agente: 'cobranza', clienteId: 'c-lavadero-3', fecha: '2026-12-13', canal: 'email',
  partes: ['amable'], mes: null, titulo: 'Lavadero 3', resumen: 'Recordatorio amable: 1 cuota atrasada.', estado: 'pendiente',
};
const vacio: Guardado = { config: CONFIG_PREDETERMINADA, historial: [] };
const nombres = { 'c-a': 'Comercio A', 'c-b': 'Comercio B' };

test('agregarItem: no repite un id que ya está (simular dos veces no duplica)', () => {
  const una = agregarItem([], item);
  assert.equal(agregarItem(una, item).length, 1);
  assert.equal(agregarItem(una, { ...item, id: 'otro' }).length, 2);
});

test('resolverItem: pasa un pendiente a aprobado o rechazado; lo ya resuelto o inexistente no cambia', () => {
  const lista = [item];
  assert.equal(resolverItem(lista, item.id, 'aprobado')[0]!.estado, 'aprobado');
  assert.equal(resolverItem(lista, item.id, 'rechazado')[0]!.estado, 'rechazado');
  const aprobada = resolverItem(lista, item.id, 'aprobado');
  assert.equal(resolverItem(aprobada, item.id, 'rechazado')[0]!.estado, 'aprobado');
  assert.deepEqual(resolverItem(lista, 'no-existe', 'aprobado'), lista);
  assert.equal(lista[0]!.estado, 'pendiente');
});

test('pendientesDeBandeja: solo los pendientes, en el orden dado', () => {
  const lista = [item, { ...item, id: 'b', estado: 'aprobado' as const }, { ...item, id: 'c' }];
  assert.deepEqual(pendientesDeBandeja(lista).map((i) => i.id), [item.id, 'c']);
});

test('itemsDeGuardados: los pendientes del informe mensual de cada comercio, sin copiar su historial a otro lado', () => {
  const a = agregarPendiente(vacio, { mes: '2026-11', canal: 'whatsapp', destinatario: '+1 787-555-0100', fecha: '2026-12-13' }, '2026-11-whatsapp');
  const b = agregarEnviado(agregarPendiente(vacio, { mes: '2026-11', canal: 'email', destinatario: 'x@y.example', fecha: '2026-12-13' }, '2026-11-email'), { mes: '2026-10', canal: 'email', destinatario: 'x@y.example', fecha: '2026-11-02' }, '2026-10-email');
  const items = itemsDeGuardados({ 'c-a': a, 'c-b': b, 'c-fantasma': a }, nombres);
  assert.deepEqual(items.map((i) => i.id), ['informe_cliente:c-a:2026-11-whatsapp', 'informe_cliente:c-b:2026-11-email']);
  assert.deepEqual(items[0], {
    id: 'informe_cliente:c-a:2026-11-whatsapp', agente: 'informe_cliente', clienteId: 'c-a', fecha: '2026-12-13', canal: 'whatsapp',
    partes: ['informe_mensual'], mes: '2026-11', titulo: 'Comercio A', resumen: 'Informe de noviembre 2026', estado: 'pendiente',
  });
});

test('leerBandeja: descarta lo inválido item por item y nunca lanza', () => {
  assert.deepEqual(leerBandeja([item, { ...item, estado: 'volando' }, { ...item, partes: [] }, { ...item, partes: ['x'] }, { ...item, canal: 'sms' }, 7]), [item]);
  for (const malo of [null, 'x', {}, undefined]) assert.deepEqual(leerBandeja(malo), []);
});
