import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analizarMes, cargarCartera } from '../datos/cargarCartera.ts';
import { HORIZONTES, proyectarHorizonte } from '../../core/proyeccion.ts';
import { generarAnalisisPdf, nombreArchivoAnalisis } from './analisisPdf.ts';

function textoDelPdf(pdf: Uint8Array): string {
  const crudo = Buffer.from(pdf).toString('latin1');
  return [...crudo.matchAll(/<([0-9a-f]+)>/g)].map((m) => Buffer.from(m[1]!, 'hex').toString('latin1')).join('');
}

test('el PDF del análisis trae el titular, la recomendación, la etiqueta de demostración y la proyección', async () => {
  const { clientes } = await cargarCartera();
  const informe = clientes.find((c) => c.clienteId === 'c-restaurante')!;
  const analisis = await analizarMes(informe, '2026-11');
  const horizonte = proyectarHorizonte(informe.proyeccion!, informe.estadoPrestamo, informe.fechaCorte, 90);
  const pdf = await generarAnalisisPdf(informe, analisis, horizonte, { comprimir: false });
  assert.equal(Buffer.from(pdf.subarray(0, 5)).toString('latin1'), '%PDF-');
  const texto = textoDelPdf(pdf);
  for (const frase of ['Restaurante El Coquí', 'Análisis de demostración', 'noviembre 2026', 'RECOMENDACIÓN', 'Proyección a 90 días', 'Cobertura proyectada', 'Fecha estimada de saldo', 'no una garantía']) {
    assert.ok(texto.includes(frase), `falta "${frase}"`);
  }
});

test('se generan los PDF de los 20 comercios, con cada horizonte, sin error', async () => {
  const { clientes } = await cargarCartera();
  for (const c of clientes) {
    for (const dias of HORIZONTES) {
      const analisis = await analizarMes(c, c.meses.at(-1)!.mes);
      const h = c.proyeccion === null ? null : proyectarHorizonte(c.proyeccion, c.estadoPrestamo, c.fechaCorte, dias);
      const pdf = await generarAnalisisPdf(c, analisis, h);
      assert.ok(pdf.length > 1000, `${c.clienteId} ${dias}`);
    }
  }
});

test('nombreArchivoAnalisis: id, mes y horizonte, sin caracteres raros', () => {
  assert.equal(nombreArchivoAnalisis('c-salon', '2026-11', 90), 'analisis-c-salon-2026-11-90d.pdf');
  assert.equal(nombreArchivoAnalisis('a/b c', '2026-11', 60), 'analisis-a_b_c-2026-11-60d.pdf');
});

test('D93: el encabezado lleva el logo B2B', async () => {
  const { clientes } = await cargarCartera();
  const pdf = await generarAnalisisPdf(clientes[0]!, await analizarMes(clientes[0]!, '2026-11'), null, { comprimir: false });
  assert.match(Buffer.from(pdf).toString('latin1'), /\/Subtype \/Image/);
});

test('D134: el PDF de un comercio de Turismo dice que incluye la temporada alta; los demás, que no la consideran', async () => {
  const { clientes } = await cargarCartera();
  const textoDe = async (id: string): Promise<string> => {
    const c = clientes.find((x) => x.clienteId === id)!;
    const horizonte = proyectarHorizonte(c.proyeccion!, c.estadoPrestamo, c.fechaCorte, 90);
    return textoDelPdf(await generarAnalisisPdf(c, await analizarMes(c, '2026-11'), horizonte, { comprimir: false }));
  };
  const hotel = await textoDe('c-hotel');
  assert.ok(hotel.includes('Incluye temporada alta'));
  assert.ok(!hotel.includes('estacionalidad'));
  assert.ok((await textoDe('c-restaurante')).includes('estacionalidad'));
});
