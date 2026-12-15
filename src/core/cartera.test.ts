import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearProviders } from '../providers/index.ts';
import type { Cliente, MedioPago, Venta } from '../domain/types.ts';
import { sumarDias } from '../domain/fechas.ts';
import type { Alerta, Estado } from './alertas.ts';
import { construirCartera, estadoDe, filaCartera, ordenarCartera, type FilaCartera } from './cartera.ts';
import type { DatosCliente } from './datos.ts';

const CORTE = '2026-12-13';
const RANGO = { desde: '2026-08-16', hasta: CORTE };
const hace = (dias: number) => sumarDias(CORTE, -dias);
let seq = 0;
const v = (fecha: string, monto: number, medio: MedioPago = 'tarjeta'): Venta => ({
  id: `v${seq++}`, clienteId: 'x', fecha, monto, canal: 'caja', medio, producto: 'x',
});
const cliente = (cuotaSemanal: number): Cliente => ({
  id: 'x', nombre: 'Negocio X', rubro: 'salon', prestamo: { montoOtorgado: 0, totalAPagar: 0, cuotaSemanal, fechaInicio: '2026-06-01' },
});
const datos = (ventas: Venta[], cuotaSemanal: number): DatosCliente => ({ cliente: cliente(cuotaSemanal), ventas, depositos: [], pagos: [], rango: RANGO });

const alertaCobertura = (severidad: 'atencion' | 'riesgo'): Alerta => ({
  tipo: 'cobertura_baja', severidad, evidencia: { cobertura: 1, ventasSemanales: 1, cuotaSemanal: 1 },
});

test('estadoDe: la peor severidad entre las alertas; sin alertas es ok (D12)', () => {
  assert.equal(estadoDe([]), 'ok');
  assert.equal(estadoDe([alertaCobertura('atencion')]), 'atencion');
  assert.equal(estadoDe([alertaCobertura('atencion'), alertaCobertura('riesgo')]), 'riesgo');
  assert.equal(estadoDe([alertaCobertura('riesgo'), alertaCobertura('atencion')]), 'riesgo');
});

test('filaCartera: cliente sano con ventas 30 días, variación, cobertura y estado ok', () => {
  // 12.000 en los últimos 30 días contra 6.000 en los 30 previos; cuota 1.000 => cobertura 3x exacto.
  const fila = filaCartera(datos([v(hace(1), 12_000), v(hace(40), 6_000)], 1000));
  assert.deepEqual(fila, {
    clienteId: 'x', nombre: 'Negocio X', rubro: 'salon',
    ventas30d: 12_000, variacion30d: 1, cobertura: 3, estado: 'ok', alertas: [],
    montoPrestamo: 0, saldo: 0, fraccionPagada: 0, candidatoRenovar: false, proximoPago: null, cobradoMes: 0, cuotasAtrasadas: 0, montoProximoPago: 0, aceptaCripto: false, // este préstamo de prueba no tiene cuotas: total a pagar 0
  });
});

test('D86: aceptaCripto es cierto si el comercio tiene cobros en cripto, y falso si no', () => {
  assert.equal(filaCartera(datos([v(hace(1), 12_000)], 1000)).aceptaCripto, false);
  assert.equal(filaCartera(datos([v(hace(1), 12_000), v(hace(2), 500, 'cripto')], 1000)).aceptaCripto, true);
});

test('filaCartera: cobertura bajo 3x es Atención y bajo 1,5x es Riesgo', () => {
  // Con saldo: sin pagos, el préstamo sigue debiéndose (con saldo cero no hay alerta de cobertura, D35).
  const conSaldo = (ventas: Venta[]): DatosCliente => {
    const d = datos(ventas, 1000);
    return { ...d, cliente: { ...d.cliente, prestamo: { ...d.cliente.prestamo, totalAPagar: 20_000, fechaInicio: '2026-12-10' } } }; // sin cuotas vencidas
  };
  assert.equal(filaCartera(conSaldo([v(hace(1), 8_000)])).estado, 'atencion'); // 2x
  assert.equal(filaCartera(conSaldo([v(hace(1), 1_000)])).estado, 'riesgo'); // 0,25x
});

const fila = (clienteId: string, estado: Estado, cobertura: number): FilaCartera => ({
  clienteId, nombre: clienteId, rubro: 'salon', ventas30d: 0, variacion30d: null, cobertura, estado, alertas: [], montoPrestamo: 0, saldo: 0, fraccionPagada: 0, candidatoRenovar: false, proximoPago: null, cobradoMes: 0, cuotasAtrasadas: 0, montoProximoPago: 0, aceptaCripto: false,
});

test('ordenarCartera: riesgo, atención, ok; dentro de cada grupo por cobertura ascendente, desempate por id', () => {
  const filas = [
    fila('a-ok-3', 'ok', 3), fila('b-riesgo-9', 'riesgo', 9), fila('c-atencion-2', 'atencion', 2),
    fila('d-ok-1', 'ok', 1), fila('e-riesgo-4', 'riesgo', 4), fila('f-riesgo-4', 'riesgo', 4),
  ];
  const copia = [...filas];
  assert.deepEqual(ordenarCartera(filas).map((f) => f.clienteId), [
    'e-riesgo-4', 'f-riesgo-4', 'b-riesgo-9', 'c-atencion-2', 'd-ok-1', 'a-ok-3',
  ]);
  assert.deepEqual(filas, copia); // no muta la entrada
});

// Los escenarios de PLAN son de los 4 clientes originales; el mock tiene más comercios desde D28.
const ORIGINALES = ['c-lavadero', 'c-salon', 'c-restaurante', 'c-ganaderia'];

test('mock: la cartera sale ordenada salón, restaurante (Riesgo), ganadería, lavadero (Estable)', async () => {
  const p = crearProviders('mock');
  const hasta = p.fechaCorte();
  const rango = { desde: sumarDias(hasta, -119), hasta };
  const todos: DatosCliente[] = await Promise.all(
    (await p.clientes.listar()).filter((c) => ORIGINALES.includes(c.id)).map(async (c) => ({
      cliente: c,
      ventas: await p.ventas.ventas(c.id, rango),
      depositos: await p.banco.depositos(c.id, rango),
      pagos: await p.pagos.pagos(c.id, { desde: c.prestamo.fechaInicio, hasta }),
      rango,
    })),
  );
  const cartera = construirCartera(todos);
  assert.deepEqual(cartera.map((f) => [f.clienteId, f.estado]), [
    ['c-salon', 'riesgo'], ['c-restaurante', 'riesgo'], ['c-ganaderia', 'ok'], ['c-lavadero', 'ok'],
  ]);
  // Dentro de Riesgo gana la cobertura menor (9,2x salón contra 12,0x restaurante); en Estable, 4,7x ganadería contra 10,7x lavadero.
  assert.deepEqual(cartera.map((f) => f.cobertura.toFixed(1)), ['9.2', '12.0', '4.7', '10.7']);
  assert.ok(cartera[0]!.variacion30d !== null && cartera[0]!.variacion30d < -0.1); // la caída del salón se ve en la fila
});

test('filaCartera: saldo, % pagado y candidato a renovar salen del préstamo y los pagos (D57)', () => {
  const base = datos([v(hace(1), 12_000)], 1000); // cobertura 3x: sin alertas
  const prestamo = { ...base.cliente.prestamo, totalAPagar: 20_000, fechaInicio: '2026-12-10' };
  const conPagos = (monto: number): DatosCliente => ({
    ...base, cliente: { ...base.cliente, prestamo }, pagos: [{ id: 'p1', clienteId: 'x', fecha: '2026-12-11', monto }],
  });
  const al70 = filaCartera(conPagos(14_000)); // justo el 70%: ya puede aplicar y no tiene alertas
  assert.equal(al70.saldo, 6_000);
  assert.equal(al70.fraccionPagada, 0.7);
  assert.equal(al70.candidatoRenovar, true);
  const poco = filaCartera(conPagos(5_000)); // 25%: todavía no puede volver a aplicar
  assert.equal(poco.saldo, 15_000);
  assert.equal(poco.fraccionPagada, 0.25);
  assert.equal(poco.candidatoRenovar, false);
});

test('filaCartera: cobrado del mes, cuotas atrasadas y monto de la próxima cuota (Inicio)', () => {
  const base = datos([v(hace(1), 12_000)], 1000);
  // Inicio 2026-11-02, 6 cuotas de 1.000 y una última de 500; vencen los lunes. Al 12-13 vencieron 6 (11-09 ... 12-14 no: 5).
  const prestamo = { montoOtorgado: 6_000, totalAPagar: 6_500, cuotaSemanal: 1000, fechaInicio: '2026-11-02' };
  const pagos = [
    { id: 'a', clienteId: 'x', fecha: '2026-11-09', monto: 1000 }, { id: 'b', clienteId: 'x', fecha: '2026-11-16', monto: 1000 },
    { id: 'c', clienteId: 'x', fecha: '2026-12-03', monto: 1000 }, { id: 'd', clienteId: 'x', fecha: '2026-12-10', monto: 1000 },
  ];
  const f = filaCartera({ ...base, cliente: { ...base.cliente, prestamo }, pagos });
  assert.equal(f.cobradoMes, 2000); // solo los de diciembre
  assert.equal(f.cuotasAtrasadas, 1); // 5 vencidas, 4 pagadas
  assert.equal(f.proximoPago, '2026-12-14');
  assert.equal(f.montoProximoPago, 1000);
  // Inicio 2026-10-26: la cuota 7 (la última, por 500) vence el 2026-12-14.
  const ultima = filaCartera({ ...base, cliente: { ...base.cliente, prestamo: { ...prestamo, fechaInicio: '2026-10-26' } }, pagos: [] });
  assert.equal(ultima.proximoPago, '2026-12-14');
  assert.equal(ultima.montoProximoPago, 500);
});
