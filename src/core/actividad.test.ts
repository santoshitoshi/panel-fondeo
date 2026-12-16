import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ETIQUETA_ACCION, MAX_ACTIVIDAD, leerActividad, registrar, type RegistroActividad } from './actividad.ts';

const ana = { usuario: 'analista', rol: 'analista' } as const;
const sup = { usuario: 'supervisor', rol: 'supervisor' } as const;
const base: RegistroActividad = { id: 'a1', fecha: '2026-12-13', agente: 'cobranza', accion: 'preparado', detalle: '3 avisos', clienteId: null, preparadoPor: ana, aprobadoPor: null };

test('registrar: lo más nuevo va primero y la lista no pasa del tope', () => {
  let lista: RegistroActividad[] = [];
  for (let i = 0; i < MAX_ACTIVIDAD + 5; i++) lista = registrar(lista, { ...base, id: `r${i}` });
  assert.equal(lista.length, MAX_ACTIVIDAD);
  assert.equal(lista[0]!.id, `r${MAX_ACTIVIDAD + 4}`);
});

test('registrar no modifica la lista de entrada', () => {
  const antes: RegistroActividad[] = [base];
  registrar(antes, { ...base, id: 'a2' });
  assert.equal(antes.length, 1);
});

test('cada acción tiene su etiqueta en español', () => {
  assert.equal(ETIQUETA_ACCION.aprobado_enviado, 'Aprobado y enviado (simulado)');
  for (const a of Object.values(ETIQUETA_ACCION)) assert.ok(a.length > 0);
});

test('leerActividad: descarta lo inválido registro por registro y nunca lanza', () => {
  const bueno = { ...base, accion: 'aprobado_enviado', aprobadoPor: sup };
  const lista = leerActividad([bueno, { ...base, accion: 'inventada' }, { ...base, agente: 'x' }, { ...base, aprobadoPor: { usuario: 'a', rol: 'rey' } }, 'basura', null, { ...base, fecha: 'ayer' }]);
  assert.deepEqual(lista, [bueno]);
  for (const malo of [null, undefined, 3, 'x', {}]) assert.deepEqual(leerActividad(malo), []);
});

test('un registro sin dato de quién preparó se conserva con null (no se inventa una persona)', () => {
  const sin = { ...base, id: 'a2', preparadoPor: null };
  assert.deepEqual(leerActividad([sin]), [sin]);
  assert.deepEqual(leerActividad([{ ...base, preparadoPor: { usuario: 5, rol: 'x' } }]), []);
});
