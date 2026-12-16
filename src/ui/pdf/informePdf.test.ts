import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cargarCartera } from '../datos/cargarCartera.ts';
import { formatearCentavos } from '../../core/formato.ts';
import { generarInformePdf, nombreArchivoInforme } from './informePdf.ts';

// Sin comprimir, pdfkit escribe el texto como cadenas hexadecimales: las juntamos para poder buscar frases.
function textoDelPdf(pdf: Uint8Array): string {
  const crudo = Buffer.from(pdf).toString('latin1');
  return [...crudo.matchAll(/<([0-9a-f]+)>/g)].map((m) => Buffer.from(m[1]!, 'hex').toString('latin1')).join('');
}

const paginas = (pdf: Uint8Array) => (Buffer.from(pdf).toString('latin1').match(/\/Type \/Page\b(?!s)/g) ?? []).length;

test('el PDF del restaurante es un PDF de varias páginas con su estado, su alerta y sus números', async () => {
  const { clientes } = await cargarCartera();
  const informe = clientes.find((c) => c.clienteId === 'c-restaurante')!;
  const pdf = await generarInformePdf(informe, { comprimir: false });
  assert.equal(Buffer.from(pdf.subarray(0, 5)).toString('latin1'), '%PDF-');
  assert.ok(paginas(pdf) >= 1);
  const texto = textoDelPdf(pdf);
  for (const frase of [
    'Restaurante El Coquí', 'Riesgo', 'Por diferencia en conciliación.', 'Diferencia en conciliación',
    '$28,750.00', '10 feb 2027', 'Conciliación', 'Estimaciones', 'Renovación', 'Puede aplicar, no recomendado',
  ]) {
    assert.ok(texto.includes(frase), `falta "${frase}"`);
  }
});

test('el PDF de un comercio sano dice que no tiene alertas', async () => {
  const { clientes } = await cargarCartera();
  const pdf = await generarInformePdf(clientes.find((c) => c.clienteId === 'c-ganaderia')!, { comprimir: false });
  const texto = textoDelPdf(pdf);
  assert.ok(texto.includes('Estable'));
  assert.ok(texto.includes('Sin alertas activas.'));
  assert.ok(texto.includes('Candidato a renovar'));
});

test('se generan los 20 informes sin error', async () => {
  const { clientes } = await cargarCartera();
  for (const c of clientes) {
    const pdf = await generarInformePdf(c);
    assert.ok(pdf.length > 2000, c.clienteId);
  }
});

test('nombreArchivoInforme: id y fecha de corte, sin caracteres raros', () => {
  assert.equal(nombreArchivoInforme('c-restaurante', '2026-12-13'), 'informe-c-restaurante-2026-12-13.pdf');
});

test('el pie de página no abre páginas de más: el restaurante entra en 2 páginas', async () => {
  const { clientes } = await cargarCartera();
  const pdf = await generarInformePdf(clientes.find((c) => c.clienteId === 'c-restaurante')!, { comprimir: false });
  assert.equal(paginas(pdf), 2);
});

test('D46: el PDF trae los montos por medio de pago, el promedio móvil en la leyenda y el estado de cada semana', async () => {
  const { clientes } = await cargarCartera();
  const informe = clientes.find((c) => c.clienteId === 'c-restaurante')!;
  const texto = textoDelPdf(await generarInformePdf(informe, { comprimir: false }));
  for (const medio of ['efectivo', 'tarjeta', 'online'] as const) {
    assert.ok(texto.includes(formatearCentavos(informe.montosMedios![medio])), `falta el monto de ${medio}`);
  }
  assert.ok(texto.includes('Promedio de 7 días'));
  assert.ok(texto.includes('Con diferencia') && texto.includes('Conciliada'));
});

test('D84: el PDF de un comercio con cripto trae el medio Cripto y la columna de conciliación; el de uno sin cripto, no', async () => {
  const { clientes } = await cargarCartera();
  const con = textoDelPdf(await generarInformePdf(clientes.find((c) => c.clienteId === 'c-restaurante-5')!, { comprimir: false }));
  assert.ok(con.includes('Cripto (USDC/USDT)'));
  assert.ok(con.includes('Cripto (simulado)'));
  const sin = textoDelPdf(await generarInformePdf(clientes.find((c) => c.clienteId === 'c-ganaderia')!, { comprimir: false }));
  assert.ok(!sin.includes('Cripto'));
});

test('D93: el encabezado lleva el logo B2B', async () => {
  const { clientes } = await cargarCartera();
  const pdf = await generarInformePdf(clientes[0]!, { comprimir: false });
  assert.match(Buffer.from(pdf).toString('latin1'), /\/Subtype \/Image/);
});
