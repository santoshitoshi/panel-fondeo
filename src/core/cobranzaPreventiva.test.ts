import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cargarCartera } from '../ui/datos/cargarCartera.ts';
import { CONFIGS_PREDETERMINADAS } from './agentes.ts';
import { DIAS_AVISO_ANALISTA_PREDETERMINADO } from './agentes.ts';
import { casosDeCobranza, esAvisoAlAnalista, itemsDeCobranza, leerTareaAnalista, textoTareaAnalista, type CasoCobranza } from './cobranzaPreventiva.ts';
import { formatearCentavos } from './formato.ts';

const config = { ...CONFIGS_PREDETERMINADAS.cobranza, activo: true };
const por = (casos: readonly CasoCobranza[], paso: CasoCobranza['paso']) => casos.filter((c) => c.paso === paso).map((c) => c.clienteId).sort();
const alAnalista = (casos: readonly CasoCobranza[]) => casos.filter(esAvisoAlAnalista).map((c) => c.clienteId).sort();

test('mock al corte 2026-12-13, valores calculados a mano: se ven todos los escalones: lavadero recordatorio, lavadero-3 amable (6 días), y autos, ferretería y lavadero-4 firme (13 días) y además aviso al analista (desde los 10)', async () => {
  const casos = casosDeCobranza(await cargarCartera(), config);
  assert.deepEqual(por(casos, 'recordatorio'), ['c-lavadero']);
  assert.deepEqual(por(casos, 'amable'), ['c-lavadero-3']);
  assert.deepEqual(por(casos, 'firme'), ['c-autos', 'c-ferreteria', 'c-lavadero-4']);
  assert.deepEqual(alAnalista(casos), ['c-autos', 'c-ferreteria', 'c-lavadero-4']);
  const l3 = casos.find((c) => c.clienteId === 'c-lavadero-3')!;
  assert.equal(l3.diasAtraso, 6);
  assert.equal(l3.cuota.fecha, '2026-12-07');
  assert.equal(l3.cuotasAtrasadas, 1);
  const l4 = casos.find((c) => c.clienteId === 'c-lavadero-4')!;
  assert.equal(l4.diasAtraso, 13);
  assert.equal(l4.cuotasAtrasadas, 2);
  const rec = casos.find((c) => c.clienteId === 'c-lavadero')!;
  assert.equal(rec.diasParaVencer, 2);
  assert.deepEqual(rec.cuota, { fecha: '2026-12-15', monto: 45_000 });
});

test('el monto atrasado es el mismo que muestra la alerta de pagos atrasados (no se recalcula)', async () => {
  const informe = await cargarCartera();
  for (const caso of casosDeCobranza(informe, config).filter((c) => c.cuotasAtrasadas > 0)) {
    const alerta = informe.clientes.find((c) => c.clienteId === caso.clienteId)!.alertas.find((a) => a.tipo === 'pagos_atrasados');
    assert.ok(alerta !== undefined && alerta.tipo === 'pagos_atrasados');
    assert.equal(caso.montoAtrasado, alerta.evidencia.montoAtrasado, caso.clienteId);
  }
});

test('bordes de los escalones: el umbral es inclusivo (6 días es amable desde 6, y no hay aviso con 7)', async () => {
  const informe = await cargarCartera();
  const paso = (cfg: Partial<typeof config>, id: string) => casosDeCobranza(informe, { ...config, diasAnalista: 15, ...cfg }).find((c) => c.clienteId === id)?.paso ?? null;
  assert.equal(paso({ diasAmable: 6, diasFirme: 8 }, 'c-lavadero-3'), 'amable');
  assert.equal(paso({ diasAmable: 7, diasFirme: 8 }, 'c-lavadero-3'), null);
  assert.equal(paso({ diasFirme: 13 }, 'c-lavadero-4'), 'firme');
  assert.equal(paso({ diasFirme: 14 }, 'c-lavadero-4'), 'amable');
  const analista = (cfg: Partial<typeof config>) => casosDeCobranza(informe, { ...config, ...cfg }).find((c) => c.clienteId === 'c-lavadero-4')!;
  assert.equal(analista({ diasAnalista: 13 }).avisoAnalista, true);
  assert.equal(analista({ diasAnalista: 14 }).avisoAnalista, false);
  // el aviso al analista se SUMA al firme: nunca lo reemplaza
  assert.equal(analista({ diasAnalista: 13 }).paso, 'firme');
  assert.equal(analista({ diasAnalista: 10, diasFirme: 12 }).paso, 'firme');
});

test('el recordatorio solo sale cuando faltan exactamente `diasAntes` días: otro día no hay aviso repetido', async () => {
  const informe = await cargarCartera();
  const ids = (diasAntes: number) => casosDeCobranza(informe, { ...config, diasAntes }).filter((c) => c.paso === 'recordatorio').map((c) => c.clienteId);
  assert.ok(ids(2).includes('c-lavadero') && !ids(1).includes('c-lavadero') && !ids(3).includes('c-lavadero'));
  assert.ok(ids(3).includes('c-restaurante')); // vence el 12-16
  assert.ok(ids(1).length > 20); // casi toda la cartera vence el 12-14
});

test('quien está atrasado no recibe recordatorio de la próxima cuota, y un préstamo saldado no recibe nada', async () => {
  const informe = await cargarCartera();
  const casos = casosDeCobranza(informe, { ...config, diasAntes: 1 });
  for (const atrasado of ['c-autos', 'c-lavadero-3']) assert.ok(!casos.some((c) => c.clienteId === atrasado && c.paso === 'recordatorio'));
  const saldados = informe.clientes.filter((c) => c.estadoPrestamo.saldado).map((c) => c.clienteId);
  assert.ok(saldados.length > 0);
  for (const id of saldados) assert.ok(!casos.some((c) => c.clienteId === id), id);
});

test('orden: lo más grave primero, y a igual paso, más días de atraso primero', async () => {
  const casos = casosDeCobranza(await cargarCartera(), config);
  const rango = (c: CasoCobranza) => ({ firme: 0, amable: 1, recordatorio: 2 })[c.paso];
  for (let i = 1; i < casos.length; i++) assert.ok(rango(casos[i - 1]!) <= rango(casos[i]!));
});

test('el aviso al analista es una tarea interna con lo que ya se hizo; no es un mensaje al cliente', async () => {
  const casos = casosDeCobranza(await cargarCartera(), config);
  const caso = casos.find((c) => c.clienteId === 'c-lavadero-4')!;
  assert.equal(caso.paso, 'firme');
  assert.equal(caso.avisoAnalista, true);
  assert.ok(textoTareaAnalista(caso).includes(caso.nombre));
  assert.match(textoTareaAnalista(caso), /13 días/);
  assert.match(textoTareaAnalista(caso), /contacto directo/);
});

test('la escalera completa se ve según la fecha de los datos (D83): firme a los 8 días, aviso al analista desde los 10', async () => {
  const al = async (fecha: string) => casosDeCobranza(await cargarCartera(fecha), config);
  const dia8 = await al('2026-12-08');
  assert.deepEqual(por(dia8, 'amable'), ['c-lavadero-3']); // venció el 12-07: 1 día
  assert.deepEqual(por(dia8, 'firme'), ['c-autos', 'c-ferreteria', 'c-lavadero-4']); // vencieron el 11-30: 8 días
  const dia10 = await al('2026-12-10');
  assert.deepEqual(alAnalista(dia8), []); // a los 8 días todavía no
  assert.deepEqual(por(dia10, 'firme'), ['c-autos', 'c-ferreteria', 'c-lavadero-4']); // el firme sigue
  assert.deepEqual(alAnalista(dia10), ['c-autos', 'c-ferreteria', 'c-lavadero-4']); // 10 días: el borde es inclusivo
  assert.equal(DIAS_AVISO_ANALISTA_PREDETERMINADO, config.diasAnalista);
});

test('itemsDeCobranza: un ítem por cliente para la bandeja, con su canal; el aviso al analista se suma, no es un ítem aparte', async () => {
  const casos = casosDeCobranza(await cargarCartera(), config);
  const items = itemsDeCobranza(casos, { 'c-lavadero-3': 'whatsapp' });
  assert.deepEqual(items.map((i) => i.clienteId).sort(), ['c-autos', 'c-ferreteria', 'c-lavadero', 'c-lavadero-3', 'c-lavadero-4']); // los 3 firmes siguen recibiendo su aviso
  assert.deepEqual(items.filter((i) => i.partes[0] === 'firme').length, 3);
  const amable = items.find((i) => i.clienteId === 'c-lavadero-3')!;
  assert.deepEqual({ ...amable, titulo: '', resumen: '' }, {
    id: 'cobranza:c-lavadero-3:2026-12-13', agente: 'cobranza', clienteId: 'c-lavadero-3', fecha: '2026-12-13', canal: 'whatsapp',
    partes: ['amable'], mes: null, titulo: '', resumen: '', estado: 'pendiente',
  });
  assert.equal(items.find((i) => i.clienteId === 'c-lavadero')!.canal, 'email'); // sin canal elegido: email
  assert.match(amable.resumen, /^Recordatorio amable: 1 cuota atrasada/);
  assert.match(items.find((i) => i.clienteId === 'c-lavadero')!.resumen, /^Recordatorio de cuota/);
});

test('lo que escribe textoTareaAnalista se puede volver a leer (D107)', async () => {
  const casos = casosDeCobranza(await cargarCartera('2026-12-13'), config).filter(esAvisoAlAnalista);
  assert.ok(casos.length > 0);
  for (const c of casos) assert.deepEqual(leerTareaAnalista(textoTareaAnalista(c)), { monto: formatearCentavos(c.montoAtrasado), dias: c.diasAtraso });
});
