// Análisis del comercio como PDF (D62): el análisis mensual y la proyección al horizonte elegido, tal como
// se ven en el panel "Informe IA". Corre en el servidor. Reusa el estilo y las piezas del informe (informePdf.ts).

import PDFDocument from 'pdfkit';
import type { AnalisisMensual } from '../../core/analisisDemo.ts';
import type { InformeCliente } from '../../core/informe.ts';
import type { ProyeccionHorizonte } from '../../core/proyeccion.ts';
import { etiquetaEstado, etiquetaRubro, formatearCentavos, formatearCobertura, formatearFechaLarga } from '../../core/formato.ts';
import { maximoDelEje } from '../../core/grafico.ts';
import type { Temporada } from '../../core/estacionalidad.ts';
import { etiquetaSector, sectorDeRubro } from '../../core/sectores.ts';
import { ANCHO, ANCHO_CABECERA, asegurar, BASE, COLOR, COLOR_ESTADO, grilla, logo, MARGEN, parrafo, titulo, type Doc } from './informePdf.ts';

export const nombreArchivoAnalisis = (clienteId: string, mes: string, dias: number): string =>
  `analisis-${clienteId.replace(/[^A-Za-z0-9_-]/g, '_')}-${mes}-${dias}d.pdf`;

function cabecera(doc: Doc, c: InformeCliente, origen: string): void {
  logo(doc);
  doc.font('Helvetica').fontSize(8).fillColor(COLOR.suave).text('ANÁLISIS DEL COMERCIO', MARGEN, MARGEN, { characterSpacing: 0.6 });
  doc.font('Helvetica-Bold').fontSize(20).fillColor(COLOR.texto).text(c.nombre, MARGEN, doc.y + 2, { width: ANCHO_CABECERA });
  doc.font('Helvetica').fontSize(10).fillColor(COLOR.suave)
    .text(`${etiquetaSector(sectorDeRubro(c.rubro))} · ${etiquetaRubro(c.rubro)} · Datos al ${formatearFechaLarga(c.fechaCorte)}`);
  doc.font('Helvetica-Bold').fontSize(9).fillColor(COLOR.caja).text(origen, MARGEN, doc.y + 4);
}

function mensual(doc: Doc, a: AnalisisMensual): void {
  titulo(doc, `Análisis mensual · ${a.etiquetaMes}`, a.parcial ? 'mes en curso' : undefined);
  if (a.entrada !== undefined) parrafo(doc, a.entrada);
  doc.font('Helvetica-Bold').fontSize(12).fillColor(COLOR.texto).text(a.titular, MARGEN, doc.y, { width: ANCHO });
  doc.moveDown(0.5);
  for (const p of a.puntos) parrafo(doc, `•  ${p.texto}`);
  doc.moveDown(0.6);
  asegurar(doc, 60);
  const { fuerte, suave } = COLOR_ESTADO[a.recomendacion.estado];
  const y = doc.y;
  const alto = doc.font('Helvetica').fontSize(10).heightOfString(a.recomendacion.texto, { width: ANCHO - 30 }) + 32;
  doc.rect(MARGEN, y, ANCHO, alto).fill(suave);
  doc.rect(MARGEN, y, 5, alto).fill(fuerte);
  doc.font('Helvetica-Bold').fontSize(8).fillColor(fuerte).text('RECOMENDACIÓN', MARGEN + 16, y + 10, { characterSpacing: 0.6 });
  doc.font('Helvetica').fontSize(10).fillColor(COLOR.texto).text(a.recomendacion.texto, MARGEN + 16, y + 22, { width: ANCHO - 30 });
  doc.y = y + alto + 4;
  if (a.cierre !== undefined) parrafo(doc, a.cierre);
}

const ALTO_GRAFICO = 130;

/** Banda de incertidumbre (peor a mejor semana), línea central y línea de lo que hay que cubrir. */
function grafico(doc: Doc, h: ProyeccionHorizonte): void {
  asegurar(doc, ALTO_GRAFICO + 40);
  const izq = MARGEN + 44;
  const ancho = ANCHO - 54;
  const y0 = doc.y + 6;
  const maximo = maximoDelEje(Math.max(h.ventas.alto, h.obligacion));
  const x = (dia: number) => izq + (dia / h.dias) * ancho;
  const y = (monto: number) => y0 + ALTO_GRAFICO - (monto / maximo) * ALTO_GRAFICO;

  doc.moveTo(izq, y0 + ALTO_GRAFICO).lineTo(izq + ancho, y0 + ALTO_GRAFICO).lineWidth(0.5).strokeColor(COLOR.borde).stroke();
  doc.font('Helvetica').fontSize(7).fillColor(COLOR.suave);
  doc.text('$0', MARGEN, y0 + ALTO_GRAFICO - 5, { width: 38, align: 'right', lineBreak: false });
  doc.text(formatearCentavos(maximo), MARGEN, y0 - 3, { width: 38, align: 'right', lineBreak: false });
  doc.text('Hoy', izq, y0 + ALTO_GRAFICO + 4, { lineBreak: false });
  doc.text(formatearFechaLarga(h.hasta), izq + ancho - 70, y0 + ALTO_GRAFICO + 4, { width: 70, align: 'right', lineBreak: false });

  const [primero, ...resto] = h.puntos;
  doc.moveTo(x(primero!.dia), y(primero!.alto));
  for (const p of resto) doc.lineTo(x(p.dia), y(p.alto));
  for (const p of [...h.puntos].reverse()) doc.lineTo(x(p.dia), y(p.bajo));
  doc.closePath().fillColor('#eef0ff').fill();

  doc.moveTo(x(primero!.dia), y(primero!.obligacion));
  for (const p of resto) doc.lineTo(x(p.dia), y(p.obligacion));
  doc.lineWidth(1).dash(3, { space: 3 }).strokeColor(COLOR.suave).stroke().undash();

  doc.moveTo(x(primero!.dia), y(primero!.central));
  for (const p of resto) doc.lineTo(x(p.dia), y(p.central));
  doc.lineWidth(1.6).strokeColor(COLOR.caja).stroke();
  doc.y = y0 + ALTO_GRAFICO + 18;
  parrafo(doc, 'Línea sólida: ventas acumuladas estimadas. Zona celeste: de la peor a la mejor semana. Línea punteada: cuotas a cubrir.', { suave: true });
}

function proyeccion(doc: Doc, h: ProyeccionHorizonte | null, temporada: Temporada | null): void {
  titulo(doc, h === null ? 'Proyección' : `Proyección a ${h.dias} días`, 'estimación');
  if (h === null) {
    parrafo(doc, 'Faltan datos: se necesitan 4 semanas completas de ventas para estimar.');
    return;
  }
  if (temporada !== null) parrafo(doc, `${temporada.nota}.`, { suave: true });
  const estado = h.estadoCentral;
  grilla(doc, [
    { etiqueta: 'Ventas proyectadas', valor: formatearCentavos(h.ventas.central), nota: `Entre ${formatearCentavos(h.ventas.bajo)} y ${formatearCentavos(h.ventas.alto)}` },
    {
      etiqueta: 'Cobertura proyectada',
      valor: h.cobertura === null ? 'Sin cuotas por cubrir' : `${formatearCobertura(h.cobertura.central)} · ${etiquetaEstado(estado!)}`,
      ...(h.cobertura === null ? {} : { nota: `Peor semana ${formatearCobertura(h.cobertura.bajo)}`, color: COLOR_ESTADO[estado!].fuerte }),
    },
    {
      etiqueta: 'Fecha estimada de saldo',
      valor: h.saldado ? 'Saldado' : h.fechaSaldo === null ? 'Sin dato' : formatearFechaLarga(h.fechaSaldo),
      ...(h.saldado ? {} : { nota: h.saldaEnHorizonte ? 'Dentro del horizonte' : 'Después del horizonte' }),
    },
  ]);
  grafico(doc, h);
}

export function generarAnalisisPdf(
  c: InformeCliente, analisis: AnalisisMensual, horizonte: ProyeccionHorizonte | null, { comprimir = true }: { comprimir?: boolean } = {},
): Promise<Uint8Array> {
  return new Promise((resolver, rechazar) => {
    const doc = new PDFDocument({
      size: 'A4', margin: MARGEN, compress: comprimir, bufferPages: true,
      info: { Title: `Análisis ${c.nombre}`, Subject: `${analisis.etiquetaMes}, datos al ${c.fechaCorte}` },
    });
    const partes: Buffer[] = [];
    doc.on('data', (parte: Buffer) => partes.push(parte));
    doc.on('end', () => resolver(new Uint8Array(Buffer.concat(partes))));
    doc.on('error', rechazar);

    cabecera(doc, c, analisis.origen.etiqueta);
    mensual(doc, analisis);
    const temporada = c.proyeccion?.temporada ?? null;
    proyeccion(doc, horizonte, temporada);
    doc.moveDown(0.8);
    parrafo(doc, `Análisis con datos al ${formatearFechaLarga(c.fechaCorte)}. ${analisis.origen.etiqueta}. Las proyecciones son estimaciones, no una garantía: no consideran tendencia${temporada === null ? ', estacionalidad' : ''} ni feriados. Datos de demostración.`, { suave: true });

    const total = doc.bufferedPageRange().count;
    for (let i = 0; i < total; i++) {
      doc.switchToPage(i);
      doc.page.margins.bottom = 0;
      doc.font('Helvetica').fontSize(7).fillColor(COLOR.suave).text(`${c.nombre} · página ${i + 1} de ${total}`, MARGEN, BASE + 14, { width: ANCHO, align: 'right', lineBreak: false });
    }
    doc.end();
  });
}
