// Resumen de la cartera como PDF (D68): lo mismo que muestra el panel "Resumen de la cartera" de Inicio. Corre en el servidor.
// Reusa el estilo y las piezas del informe (informePdf.ts).

import PDFDocument from 'pdfkit';
import { momentoDeFecha, textoSinAcciones, tituloAcciones } from '../../core/cobranza.ts';
import { etiquetaSector } from '../../core/sectores.ts';
import { formatearCentavos, formatearFechaLarga, formatearPorcentaje, formatearVariacion } from '../../core/formato.ts';
import type { ProyeccionCobranza } from '../../core/proyeccionCartera.ts';
import type { ResumenCartera } from '../../core/resumenCartera.ts';
import { ANCHO, asegurar, BASE, COLOR, grilla, logo, MARGEN, parrafo, titulo, type Doc } from './informePdf.ts';

export const nombreArchivoResumenCartera = (corte: string): string => `resumen-cartera-${corte}.pdf`;

const TONO = { neutro: COLOR.texto, atencion: '#855a00', riesgo: '#b42318' } as const;

function cabecera(doc: Doc, r: ResumenCartera): void {
  logo(doc);
  doc.font('Helvetica').fontSize(8).fillColor(COLOR.suave).text('RESUMEN DE LA CARTERA', MARGEN, MARGEN, { characterSpacing: 0.6 });
  doc.font('Helvetica-Bold').fontSize(20).fillColor(COLOR.texto).text(`Cartera · ${r.etiquetaMes}`, MARGEN, doc.y + 2);
  doc.font('Helvetica').fontSize(10).fillColor(COLOR.suave).text(`Datos al ${formatearFechaLarga(r.corte)}${r.parcial ? ' · mes en curso' : ''}`);
  doc.font('Helvetica-Bold').fontSize(9).fillColor(COLOR.caja).text(r.origen.etiqueta, MARGEN, doc.y + 4);
}

function mensual(doc: Doc, r: ResumenCartera): void {
  titulo(doc, 'Cómo le fue a la cartera', r.parcial ? 'contra el mismo tramo del mes anterior' : undefined);
  doc.font('Helvetica-Bold').fontSize(12).fillColor(TONO[r.tono]).text(r.titular, MARGEN, doc.y, { width: ANCHO });
  doc.moveDown(0.5);
  for (const p of r.puntos) parrafo(doc, `•  ${p.texto}`);
  if (r.sectores.length > 0) {
    doc.moveDown(0.5);
    grilla(doc, r.sectores.map((s) => ({
      etiqueta: `Ventas · ${etiquetaSector(s.sector)}`,
      valor: formatearCentavos(s.ventas),
      nota: s.variacion === null ? 'Sin mes anterior con qué comparar' : `${formatearVariacion(s.variacion)} vs mes anterior`,
    })));
  }
}

function riesgos(doc: Doc, r: ResumenCartera): void {
  titulo(doc, 'Principales riesgos');
  for (const t of r.riesgos) parrafo(doc, `•  ${t}`);
}

function acciones(doc: Doc, r: ResumenCartera, momento: string): void {
  titulo(doc, tituloAcciones(momento));
  if (r.acciones.length === 0) {
    parrafo(doc, textoSinAcciones(momento));
    return;
  }
  for (const a of r.acciones) {
    asegurar(doc, 30);
    doc.font('Helvetica-Bold').fontSize(10).fillColor(COLOR.texto).text(a.nombre, MARGEN, doc.y, { continued: true });
    doc.font('Helvetica').fillColor(COLOR.suave).text(a.tipo === 'riesgo' ? '  · Riesgo' : '  · Renovación');
    doc.font('Helvetica').fontSize(10).fillColor(COLOR.texto).text(a.texto, MARGEN + 10, doc.y, { width: ANCHO - 10 });
    doc.moveDown(0.3);
  }
}

const ALTO_BARRA = 10;

/** Una fila por horizonte: la banda de la peor a la mejor semana y la marca de la estimación central, sobre lo que hay que cobrar. */
function filaProyeccion(doc: Doc, p: ProyeccionCobranza): void {
  asegurar(doc, 56);
  const y = doc.y;
  doc.font('Helvetica-Bold').fontSize(10).fillColor(COLOR.texto).text(`A ${p.dias} días`, MARGEN, y, { continued: true });
  doc.font('Helvetica').fillColor(COLOR.suave).text(`  hasta el ${formatearFechaLarga(p.hasta)}`);
  doc.font('Helvetica').fontSize(10).fillColor(COLOR.texto)
    .text(`Cobranza esperada ${formatearCentavos(p.cobranza.central)} (entre ${formatearCentavos(p.cobranza.bajo)} y ${formatearCentavos(p.cobranza.alto)}) de ${formatearCentavos(p.esperado)} por cobrar`, MARGEN, doc.y, { width: ANCHO });
  const yb = doc.y + 4;
  const x = (monto: number) => MARGEN + (p.esperado === 0 ? 0 : (monto / p.esperado) * ANCHO);
  doc.rect(MARGEN, yb, ANCHO, ALTO_BARRA).fill('#eef0ff');
  doc.rect(x(p.cobranza.bajo), yb, Math.max(1, x(p.cobranza.alto) - x(p.cobranza.bajo)), ALTO_BARRA).fill('#c7d2fe');
  doc.rect(x(p.cobranza.central) - 1, yb - 2, 2, ALTO_BARRA + 4).fill(COLOR.caja);
  doc.y = yb + ALTO_BARRA + 12;
}

function proyeccion(doc: Doc, r: ResumenCartera): void {
  titulo(doc, 'Proyección de cobranza', 'estimación');
  if (r.proyecciones.length === 0) {
    parrafo(doc, 'Faltan semanas con cuotas por vencer para estimar la cobranza.');
    return;
  }
  const tasa = r.proyecciones[0]!.tasa;
  parrafo(doc, `Tasa de cobranza de las últimas semanas: ${formatearPorcentaje(tasa.central)} (de ${formatearPorcentaje(tasa.bajo)} la peor a ${formatearPorcentaje(tasa.alto)} la mejor).`);
  doc.moveDown(0.5);
  for (const p of r.proyecciones) filaProyeccion(doc, p);
  parrafo(doc, 'La barra clara es lo que hay que cobrar (cuotas atrasadas más las que vencen); la zona más oscura va de la peor a la mejor semana reciente; la marca verde es la estimación central.', { suave: true });
}

/** `ultimoDia` es el último día cargado: si el corte del resumen es otro, las acciones dicen "al 5 dic" en vez de "de hoy" (D83). */
export function generarResumenCarteraPdf(r: ResumenCartera, { comprimir = true, ultimoDia = r.corte }: { comprimir?: boolean; ultimoDia?: string } = {}): Promise<Uint8Array> {
  return new Promise((resolver, rechazar) => {
    const doc = new PDFDocument({
      size: 'A4', margin: MARGEN, compress: comprimir, bufferPages: true,
      info: { Title: `Resumen de la cartera ${r.etiquetaMes}`, Subject: `Datos al ${r.corte}` },
    });
    const partes: Buffer[] = [];
    doc.on('data', (parte: Buffer) => partes.push(parte));
    doc.on('end', () => resolver(new Uint8Array(Buffer.concat(partes))));
    doc.on('error', rechazar);

    cabecera(doc, r);
    mensual(doc, r);
    riesgos(doc, r);
    acciones(doc, r, momentoDeFecha(r.corte, ultimoDia));
    proyeccion(doc, r);
    doc.moveDown(0.8);
    parrafo(doc, `Resumen con datos al ${formatearFechaLarga(r.corte)}. ${r.origen.etiqueta}. Las proyecciones son estimaciones, no una garantía: no consideran tendencia, estacionalidad ni feriados. Datos de demostración.`, { suave: true });

    const total = doc.bufferedPageRange().count;
    for (let i = 0; i < total; i++) {
      doc.switchToPage(i);
      doc.page.margins.bottom = 0;
      doc.font('Helvetica').fontSize(7).fillColor(COLOR.suave).text(`Resumen de la cartera · página ${i + 1} de ${total}`, MARGEN, BASE + 14, { width: ANCHO, align: 'right', lineBreak: false });
    }
    doc.end();
  });
}
