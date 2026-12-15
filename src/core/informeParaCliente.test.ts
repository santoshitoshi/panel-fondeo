import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cargarCartera } from '../ui/datos/cargarCartera.ts';
import { armarInformeParaCliente, CAMPOS_DEL_INFORME_PARA_CLIENTE, informeParaClienteDe, mesParaEnviar, textoParaCliente, type EntradaInformeCliente } from './informeParaCliente.ts';

/** Todo lo que el cliente nunca debe ver: estado, alertas, conciliación, cobertura, renovación y notas internas. */
const PALABRAS_INTERNAS = /alerta|conciliaci|cobertura|renovaci|riesgo|atenci[óo]n|atrasad|nota interna|estado/i;

const entrada = (): EntradaInformeCliente => ({
  comercio: 'Salón X',
  mes: {
    mes: '2026-11', parcial: false, total: 1_000_000, variacion: 0.25,
    montosMedios: { efectivo: 200_000, tarjeta: 500_000, online: 300_000, cripto: 0 },
    productoTop: { producto: 'Corte', monto: 400_000, participacion: 0.4 },
    pagos: { cantidad: 4, monto: 400_000 },
  },
  prestamo: { saldo: 1_500_000, cuotaSemanal: 100_000, proximoPago: '2026-12-18', fechaSaldo: '2027-03-12', saldado: false },
  fechaCorte: '2026-12-13',
});

test('el informe del cliente trae solo los campos de la lista blanca', () => {
  const i = armarInformeParaCliente(entrada());
  assert.deepEqual(Object.keys(i).sort(), [...CAMPOS_DEL_INFORME_PARA_CLIENTE].sort());
  assert.equal(i.ventas.total, 1_000_000);
  assert.equal(i.ventas.variacion, 0.25);
  assert.deepEqual(i.mediosDePago, { efectivo: 200_000, tarjeta: 500_000, online: 300_000, cripto: 0 });
  assert.deepEqual(i.productoTop, { producto: 'Corte', monto: 400_000 });
  assert.deepEqual(i.pagosRealizados, { cantidad: 4, monto: 400_000 });
  assert.equal(i.saldo, 1_500_000);
  assert.deepEqual(i.proximaCuota, { fecha: '2026-12-18', monto: 100_000 });
  assert.equal(i.fechaEstimadaSaldo, '2027-03-12');
});

test('aunque la entrada traiga campos internos de más, no pasan al informe (objeto, JSON ni texto)', () => {
  const sucia = {
    ...entrada(),
    estado: 'riesgo', alertas: [{ tipo: 'pagos_atrasados' }], conciliacion: { faltante: 'SECRETO-CONC' }, cobertura: 0.4,
    renovacion: { candidato: true }, notasInternas: 'SECRETO-NOTA', otroComercio: 'Café La Plaza',
  };
  sucia.mes = { ...sucia.mes, alertas: [{ tipo: 'caida_ventas' }], estado: 'riesgo', cuotasAtrasadasAlCierre: 3, notas: 'SECRETO-NOTA' } as typeof sucia.mes;
  sucia.prestamo = { ...sucia.prestamo, cuotasAtrasadas: 3, cobertura: 0.4 } as typeof sucia.prestamo;
  const i = armarInformeParaCliente(sucia);
  assert.deepEqual(Object.keys(i).sort(), [...CAMPOS_DEL_INFORME_PARA_CLIENTE].sort());
  const todo = JSON.stringify(i) + textoParaCliente(i).asunto + textoParaCliente(i).cuerpo;
  assert.doesNotMatch(todo, /SECRETO|Café La Plaza/);
  assert.doesNotMatch(todo, PALABRAS_INTERNAS);
});

test('préstamo saldado: sin próxima cuota ni saldo; mes en curso lo dice', () => {
  const e = entrada();
  const i = armarInformeParaCliente({ ...e, mes: { ...e.mes, parcial: true }, prestamo: { ...e.prestamo, saldo: 0, saldado: true, proximoPago: null, fechaSaldo: '2026-12-04' } });
  assert.equal(i.saldo, 0);
  assert.equal(i.proximaCuota, null);
  assert.equal(i.parcial, true);
  assert.match(textoParaCliente(i).cuerpo, /saldado/i);
  assert.match(textoParaCliente(i).cuerpo, /en lo que va de/i);
});

test('la última cuota no pasa de lo que falta por pagar', () => {
  const e = entrada();
  const i = armarInformeParaCliente({ ...e, prestamo: { ...e.prestamo, saldo: 40_000 } });
  assert.deepEqual(i.proximaCuota, { fecha: '2026-12-18', monto: 40_000 });
});

test('el texto del mensaje está en español de Puerto Rico, con tuteo, y cita las cifras', () => {
  const { asunto, cuerpo } = textoParaCliente(armarInformeParaCliente(entrada()));
  assert.equal(asunto, 'Tu resumen de noviembre 2026 · Salón X');
  for (const frase of ['$10,000.00', '25%', 'Corte', 'efectivo', 'tarjeta', '$15,000.00', '$1,000.00']) assert.ok(cuerpo.includes(frase), `falta "${frase}"`);
  assert.doesNotMatch(cuerpo, /NaN|undefined|null/);
});

test('mesParaEnviar: el último mes completo; si no hay, el último', () => {
  assert.equal(mesParaEnviar([{ mes: '2026-10', parcial: false }, { mes: '2026-11', parcial: false }, { mes: '2026-12', parcial: true }]), '2026-11');
  assert.equal(mesParaEnviar([{ mes: '2026-12', parcial: true }]), '2026-12');
  assert.equal(mesParaEnviar([]), null);
});

test('con los 20 comercios: ningún dato interno ni de otro comercio llega al cliente', async () => {
  const { clientes } = await cargarCartera();
  assert.equal(clientes.length, 20);
  for (const c of clientes) {
    for (const m of c.meses) {
      const i = informeParaClienteDe(c, m.mes);
      assert.deepEqual(Object.keys(i).sort(), [...CAMPOS_DEL_INFORME_PARA_CLIENTE].sort(), c.clienteId);
      const t = textoParaCliente(i);
      const todo = `${JSON.stringify(i)}\n${t.asunto}\n${t.cuerpo}`;
      assert.doesNotMatch(todo, PALABRAS_INTERNAS, `${c.clienteId} ${m.mes}`);
      for (const otro of clientes) if (otro.clienteId !== c.clienteId) assert.ok(!todo.includes(otro.nombre), `${c.clienteId} menciona a ${otro.nombre}`);
    }
  }
});

test('informeParaClienteDe: mes que no existe da error claro', async () => {
  const { clientes } = await cargarCartera();
  assert.throws(() => informeParaClienteDe(clientes[0]!, '1999-01'), RangeError);
});
