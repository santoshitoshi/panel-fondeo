import { test } from 'node:test';
import assert from 'node:assert/strict';
import { informeParaClienteDe, armarInformeParaCliente, type EntradaInformeCliente } from '../../core/informeParaCliente.ts';
import { cargarCartera } from '../datos/cargarCartera.ts';
import { generarInformeClientePdf, nombreArchivoInformeCliente } from './informeClientePdf.ts';

/** Lo que el cliente nunca debe ver (el mismo criterio que en core/informeParaCliente.test.ts). */
const PALABRAS_INTERNAS = /alerta|conciliaci|cobertura|renovaci|riesgo|atenci[óo]n|atrasad|nota interna|estado/i;

function textoDelPdf(pdf: Uint8Array): string {
  const crudo = Buffer.from(pdf).toString('latin1');
  return [...crudo.matchAll(/<([0-9a-f]+)>/g)].map((m) => Buffer.from(m[1]!, 'hex').toString('latin1')).join('');
}

test('el PDF del cliente trae sus cifras y ningún dato interno', async () => {
  const { clientes } = await cargarCartera();
  const c = clientes.find((x) => x.clienteId === 'c-restaurante')!;
  const pdf = await generarInformeClientePdf(informeParaClienteDe(c, '2026-11'), { comprimir: false });
  assert.equal(Buffer.from(pdf.subarray(0, 5)).toString('latin1'), '%PDF-');
  const texto = textoDelPdf(pdf);
  for (const frase of ['Restaurante El Coquí', 'noviembre 2026', 'Ventas del mes', 'Medios de pago', 'Pagos realizados', 'Saldo del préstamo', 'Próxima cuota', 'Fecha estimada de saldo']) {
    assert.ok(texto.includes(frase), `falta "${frase}"`);
  }
  assert.doesNotMatch(texto, PALABRAS_INTERNAS);
});

test('aunque la entrada traiga campos internos de más, no llegan al PDF', async () => {
  const base: EntradaInformeCliente = {
    comercio: 'Salón X',
    mes: { mes: '2026-11', parcial: false, total: 1_000_000, variacion: null, montosMedios: { efectivo: 1, tarjeta: 2, online: 3, cripto: 0 }, productoTop: null, pagos: { cantidad: 0, monto: 0 } },
    prestamo: { saldo: 500_000, cuotaSemanal: 100_000, proximoPago: '2026-12-18', fechaSaldo: '2027-01-01', saldado: false },
    fechaCorte: '2026-12-13',
  };
  const sucia = { ...base, alertas: ['SECRETO-ALERTA'], estado: 'riesgo', notasInternas: 'SECRETO-NOTA', otroComercio: 'Café La Plaza' };
  const pdf = await generarInformeClientePdf(armarInformeParaCliente(sucia), { comprimir: false });
  const texto = textoDelPdf(pdf);
  assert.ok(texto.includes('Salón X'), 'el PDF sí lleva el nombre del comercio');
  assert.doesNotMatch(texto, /SECRETO|La Plaza/);
  assert.doesNotMatch(texto, PALABRAS_INTERNAS);
});

test('se generan los PDF de los 20 comercios sin error y sin datos internos', async () => {
  const { clientes } = await cargarCartera();
  for (const c of clientes) {
    const mes = c.meses.at(-1)!.mes;
    const pdf = await generarInformeClientePdf(informeParaClienteDe(c, mes), { comprimir: false });
    assert.ok(pdf.length > 1000, c.clienteId);
    assert.doesNotMatch(textoDelPdf(pdf), PALABRAS_INTERNAS, c.clienteId);
  }
});

test('nombreArchivoInformeCliente: id y mes, sin caracteres raros', () => {
  assert.equal(nombreArchivoInformeCliente('c-salon', '2026-11'), 'resumen-c-salon-2026-11.pdf');
  assert.equal(nombreArchivoInformeCliente('a/b c', '2026-11'), 'resumen-a_b_c-2026-11.pdf');
});

test('D84: el PDF del cliente muestra lo cobrado en cripto solo si lo hubo, sin hashes ni datos de la billetera', async () => {
  const { clientes } = await cargarCartera();
  const con = textoDelPdf(await generarInformeClientePdf(informeParaClienteDe(clientes.find((c) => c.clienteId === 'c-salon-5')!, '2026-11'), { comprimir: false }));
  assert.ok(con.includes('Cripto (USDC/USDT)'));
  assert.doesNotMatch(con, /0x[0-9a-f]{8}|billetera|transferencia/i);
  const sin = textoDelPdf(await generarInformeClientePdf(informeParaClienteDe(clientes.find((c) => c.clienteId === 'c-lavadero')!, '2026-11'), { comprimir: false }));
  assert.ok(!sin.includes('Cripto'));
});

test('D93: el encabezado lleva el logo B2B', async () => {
  const { clientes } = await cargarCartera();
  const pdf = await generarInformeClientePdf(informeParaClienteDe(clientes[0]!, '2026-11'), { comprimir: false });
  assert.match(Buffer.from(pdf).toString('latin1'), /\/Subtype \/Image/);
});
