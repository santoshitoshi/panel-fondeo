import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearProviders } from '../providers/index.ts';
import type { Canal, MedioPago, Venta } from '../domain/types.ts';
import { sumarDias } from '../domain/fechas.ts';
import {
  coberturaCuota, mejorPeorDia, mezclaMedios, montosPorMedio, productoMasVendido, serieDiaria, ticketPromedio, variacionVentas, ventasPorPeriodo,
} from './metricas.ts';

const CORTE = '2026-12-13';
let seq = 0;
const v = (fecha: string, monto: number, canal: Canal = 'caja', medio: MedioPago = 'efectivo'): Venta => ({
  id: `t${seq++}`, clienteId: 'x', fecha, monto, canal, medio, producto: 'x',
});
const hace = (dias: number) => sumarDias(CORTE, -dias);
const vp = (fecha: string, monto: number, producto: string): Venta => ({ ...v(fecha, monto), producto });

// ---------- U3: ventas por período, variación, serie diaria ----------

test('ventasPorPeriodo: respeta los bordes de 7, 30 y 90 días (corte inclusive)', () => {
  const ventas = [
    v(CORTE, 1), v(hace(6), 10), // dentro de 7
    v(hace(7), 100), v(hace(29), 1000), // dentro de 30, fuera de 7
    v(hace(30), 10_000), v(hace(89), 100_000), // dentro de 90, fuera de 30
    v(hace(90), 1_000_000), // fuera de todo
    v(sumarDias(CORTE, 1), 5_000_000), // posterior al corte: se ignora
  ];
  assert.deepEqual(ventasPorPeriodo(ventas, CORTE), { d7: 11, d30: 1111, d90: 111_111 });
});

test('variacionVentas: últimos 30 días contra los 30 previos', () => {
  const ventas = [v(hace(0), 6000), v(hace(30), 10_000)];
  assert.equal(variacionVentas(ventas, CORTE), -0.4);
  const sube = [v(hace(5), 15_000), v(hace(40), 10_000)];
  assert.equal(variacionVentas(sube, CORTE), 0.5);
});

test('variacionVentas: sin ventas previas no hay base de comparación (null)', () => {
  assert.equal(variacionVentas([v(hace(3), 5000)], CORTE), null);
});

test('serieDiaria: un punto por día, ordenado, con ceros y separado por canal', () => {
  const ventas = [
    v(hace(89), 300, 'caja'), v(hace(89), 50, 'web', 'online'),
    v(hace(10), 700, 'caja'), v(hace(10), 20, 'caja', 'tarjeta'),
    v(CORTE, 90, 'web', 'online'),
    v(hace(90), 999), // fuera de la ventana
  ];
  const serie = serieDiaria(ventas, CORTE, 90);
  assert.equal(serie.length, 90);
  assert.equal(serie[0]!.fecha, hace(89));
  assert.equal(serie[89]!.fecha, CORTE);
  assert.deepEqual(serie[0], { fecha: hace(89), caja: 300, web: 50 });
  assert.deepEqual(serie[79], { fecha: hace(10), caja: 720, web: 0 });
  assert.deepEqual(serie[50], { fecha: hace(39), caja: 0, web: 0 });
  assert.deepEqual(serie[89], { fecha: CORTE, caja: 0, web: 90 });
});

test('mock: la caída de c-salon se ve en la variación y los sanos no caen', async () => {
  const p = crearProviders('mock');
  const corte = p.fechaCorte();
  const variacion = async (id: string) =>
    variacionVentas(await p.ventas.ventas(id, { desde: sumarDias(corte, -89), hasta: corte }), corte);
  const salon = await variacion('c-salon');
  assert.ok(salon !== null && salon < -0.1, `salon=${salon}`);
  for (const id of ['c-lavadero', 'c-restaurante', 'c-ganaderia']) {
    const x = await variacion(id);
    assert.ok(x !== null && x > -0.1 && x < 0.1, `${id}=${x}`);
  }
});

// ---------- U4: ticket promedio, mezcla de medios, mejor y peor día ----------

test('ticketPromedio: total / cantidad de ventas, redondeado a centavo, solo dentro de la ventana', () => {
  const ventas = [v(hace(1), 1000), v(hace(2), 2000), v(hace(3), 3000), v(hace(4), 4001), v(hace(20), 999_999)];
  assert.equal(ticketPromedio(ventas, CORTE, 10), 2500); // 10001 / 4 = 2500,25
  assert.equal(ticketPromedio([], CORTE, 10), null);
});

test('mezclaMedios: participación de cada medio sobre el total', () => {
  const ventas = [
    v(hace(1), 5000, 'caja', 'efectivo'), v(hace(2), 3000, 'caja', 'tarjeta'), v(hace(3), 2000, 'web', 'online'),
    v(hace(50), 90_000, 'caja', 'efectivo'), // fuera de la ventana
  ];
  assert.deepEqual(mezclaMedios(ventas, CORTE, 10), { efectivo: 0.5, tarjeta: 0.3, online: 0.2, cripto: 0 });
  assert.equal(mezclaMedios([], CORTE, 10), null);
});

// 14 días terminando el domingo 2026-12-13: cada día de la semana aparece exactamente 2 veces.
test('mejorPeorDia: promedio por día de la semana contando los días sin ventas', () => {
  const ventas = [
    v('2026-12-07', 3000), // lunes
    v('2026-12-08', 1000), v('2026-12-01', 500), // martes
    v('2026-12-13', 200), // domingo
  ];
  const r = mejorPeorDia(ventas, CORTE, 14);
  assert.deepEqual(r?.mejor, { dia: 1, promedio: 1500 }); // lunes: 3000 / 2
  // Miércoles a sábado empatan en 0: gana el primero en orden lunes a domingo.
  assert.deepEqual(r?.peor, { dia: 3, promedio: 0 });
});

test('mejorPeorDia: sin ventas no hay mejor ni peor día', () => {
  assert.equal(mejorPeorDia([], CORTE, 14), null);
});

test('mock: mejor y peor día coinciden con el perfil semanal de cada cliente', async () => {
  const p = crearProviders('mock');
  const corte = p.fechaCorte();
  const esperado: Record<string, { mejor: number; peor: number }> = {
    'c-lavadero': { mejor: 6, peor: 1 }, // sábado / lunes
    'c-salon': { mejor: 6, peor: 0 }, // sábado / domingo (cerrado)
    'c-restaurante': { mejor: 6, peor: 1 },
    'c-ganaderia': { mejor: 5, peor: 0 }, // viernes / domingo
  };
  for (const [id, e] of Object.entries(esperado)) {
    const ventas = await p.ventas.ventas(id, { desde: sumarDias(corte, -89), hasta: corte });
    const r = mejorPeorDia(ventas, corte, 90);
    assert.equal(r?.mejor.dia, e.mejor, `${id} mejor`);
    assert.equal(r?.peor.dia, e.peor, `${id} peor`);
  }
});

// ---------- U5: cobertura de cuota ----------

test('coberturaCuota: ventas semanales promedio de las últimas 4 semanas / cuota semanal', () => {
  const cuota = 1000;
  // 12.000 en 28 días = 3.000 por semana = 3x exacto.
  const en3x = [v(hace(0), 4000), v(hace(14), 5000), v(hace(27), 3000)];
  assert.equal(coberturaCuota(en3x, cuota, CORTE), 3);
  // 6.000 en 28 días = 1.500 por semana = 1,5x exacto.
  const en15x = [v(hace(5), 2000), v(hace(27), 4000)];
  assert.equal(coberturaCuota(en15x, cuota, CORTE), 1.5);
});

test('coberturaCuota: el día 29 hacia atrás y los días posteriores al corte no cuentan', () => {
  const ventas = [v(hace(3), 4000), v(hace(28), 900_000), v(sumarDias(CORTE, 1), 900_000)];
  assert.equal(coberturaCuota(ventas, 1000, CORTE), 1); // 4.000 / 4 semanas = 1.000 por semana
});

test('coberturaCuota: sin ventas es 0 y una cuota que no es positiva es un error', () => {
  assert.equal(coberturaCuota([], 1000, CORTE), 0);
  assert.throws(() => coberturaCuota([], 0, CORTE), RangeError);
});

test('mock: cobertura de cada cliente (10,7x / 9,2x / 12,0x / 4,7x)', async () => {
  const p = crearProviders('mock');
  const corte = p.fechaCorte();
  const esperado: Record<string, string> = {
    'c-lavadero': '10.7', 'c-salon': '9.2', 'c-restaurante': '12.0', 'c-ganaderia': '4.7',
  };
  for (const c of (await p.clientes.listar()).filter((cl) => cl.id in esperado)) { // los originales; hay más comercios desde D28
    const ventas = await p.ventas.ventas(c.id, { desde: sumarDias(corte, -27), hasta: corte });
    assert.equal(coberturaCuota(ventas, c.prestamo.cuotaSemanal, corte).toFixed(1), esperado[c.id], c.id);
  }
});

// ---------- Producto más vendido (D33) ----------

test('productoMasVendido: gana el de mayor monto, no el de más ventas', () => {
  const ventas = [vp(hace(1), 9_000, 'Tinte'), vp(hace(2), 1_000, 'Corte'), vp(hace(3), 1_000, 'Corte'), vp(hace(4), 1_000, 'Corte')];
  assert.deepEqual(productoMasVendido(ventas, CORTE, 10), { producto: 'Tinte', monto: 9_000, participacion: 0.75 });
});

test('productoMasVendido: solo cuenta la ventana, y sin ventas es null', () => {
  const ventas = [vp(hace(1), 1_000, 'Corte'), vp(hace(50), 99_000, 'Tinte')];
  assert.equal(productoMasVendido(ventas, CORTE, 10)?.producto, 'Corte');
  assert.equal(productoMasVendido([], CORTE, 10), null);
  assert.equal(productoMasVendido(ventas, CORTE, 10)?.participacion, 1);
});

test('productoMasVendido: el empate lo gana el primero por orden alfabético', () => {
  const ventas = [vp(hace(1), 500, 'Mofongo'), vp(hace(2), 500, 'Almuerzo'), vp(hace(3), 500, 'Bebidas')];
  assert.equal(productoMasVendido(ventas, CORTE, 10)?.producto, 'Almuerzo');
});

test('mock D28: cada comercio tiene un producto más vendido y los comercios de un rubro no coinciden todos', async () => {
  const p = crearProviders('mock');
  const corte = p.fechaCorte();
  const tops = new Map<string, Set<string>>();
  for (const c of await p.clientes.listar()) {
    const ventas = await p.ventas.ventas(c.id, { desde: sumarDias(corte, -89), hasta: corte });
    const top = productoMasVendido(ventas, corte, 90);
    assert.ok(top && top.participacion > 0 && top.participacion < 1, c.id);
    tops.set(c.rubro, (tops.get(c.rubro) ?? new Set()).add(top.producto));
  }
  // Solo donde hay varios comercios del mismo rubro: los sectores nuevos (D86) tienen uno por subrubro.
  const porRubro = new Map<string, number>();
  for (const c of await p.clientes.listar()) porRubro.set(c.rubro, (porRubro.get(c.rubro) ?? 0) + 1);
  for (const [rubro, productos] of tops) if ((porRubro.get(rubro) ?? 0) > 1) assert.ok(productos.size > 1, rubro);
});

test('D46 montosPorMedio: centavos exactos de cada medio en la ventana; sin ventas: null', () => {
  const ventas = [
    v(hace(1), 5001, 'caja', 'efectivo'), v(hace(2), 3000, 'caja', 'tarjeta'), v(hace(3), 1999, 'web', 'online'), v(hace(4), 1, 'caja', 'efectivo'),
    v(hace(50), 90_000, 'caja', 'efectivo'), // fuera de la ventana
  ];
  const montos = montosPorMedio(ventas, CORTE, 10)!;
  assert.deepEqual(montos, { efectivo: 5002, tarjeta: 3000, online: 1999, cripto: 0 });
  assert.equal(montos.efectivo + montos.tarjeta + montos.online, 10_001); // suma exacta, sin redondeo
  assert.equal(montosPorMedio([], CORTE, 10), null);
});
