// Informe del comercio como PDF (PLAN sección 5, D41). Corre en el servidor y arma el archivo desde el
// `InformeCliente` plano: no depende del navegador ni de la pantalla. Los textos salen de core/formato.ts.

import PDFDocument from 'pdfkit';
import type { InformeCliente } from '../../core/informe.ts';
import type { Comparacion } from '../../core/conciliacion.ts';
import type { Estado } from '../../core/alertas.ts';
import {
  etiquetaEstado, etiquetaRubro, etiquetaTipoAlerta, explicarAlerta, formatearCentavos, formatearCobertura, formatearFechaLarga,
  formatearPorcentaje, formatearVariacion, fraseEstado, nombreDia,
} from '../../core/formato.ts';
import { maximoDelEje, promedioMovil, totalesPorCanal } from '../../core/grafico.ts';
import { semanaMarcada } from '../../core/conciliacion.ts';

type Doc = InstanceType<typeof PDFDocument>;

const VENTANA_PROMEDIO = 7;

const MARGEN = 40;
const ANCHO = 595.28 - 2 * MARGEN;
const BASE = 841.89 - MARGEN;
// La misma paleta que la pantalla (D46): índigo para caja y tarjeta, violeta para web y online, celeste para efectivo.
const COLOR = {
  texto: '#1c1c1a', suave: '#6b6b66', borde: '#e3e3de', caja: '#4f46e5', web: '#a78bfa', promedio: '#1e1b4b',
  medio: { efectivo: '#38bdf8', tarjeta: '#4f46e5', online: '#a78bfa' },
};
const COLOR_ESTADO: Record<Estado, { fuerte: string; suave: string }> = {
  ok: { fuerte: '#1f7a4d', suave: '#e6f3ec' },
  atencion: { fuerte: '#9a6700', suave: '#fbf0d9' },
  riesgo: { fuerte: '#b42318', suave: '#fbe6e4' },
};

export const nombreArchivoInforme = (clienteId: string, corte: string): string => `informe-${clienteId.replace(/[^A-Za-z0-9_-]/g, '_')}-${corte}.pdf`;

/** Baja a una página nueva si lo que viene no entra. */
function asegurar(doc: Doc, alto: number): void {
  if (doc.y + alto > BASE) doc.addPage();
}

function titulo(doc: Doc, texto: string, aparte?: string): void {
  asegurar(doc, 60);
  doc.moveDown(0.8).font('Helvetica-Bold').fontSize(12).fillColor(COLOR.texto).text(texto, MARGEN, doc.y, { continued: aparte !== undefined });
  if (aparte !== undefined) doc.font('Helvetica').fontSize(9).fillColor(COLOR.suave).text(`  ${aparte}`);
  doc.moveDown(0.3);
}

function parrafo(doc: Doc, texto: string, opciones: { suave?: boolean; negrita?: boolean; color?: string } = {}): void {
  asegurar(doc, 30);
  doc.font(opciones.negrita ? 'Helvetica-Bold' : 'Helvetica').fontSize(opciones.suave ? 8 : 10)
    .fillColor(opciones.color ?? (opciones.suave ? COLOR.suave : COLOR.texto)).text(texto, MARGEN, doc.y, { width: ANCHO });
}

/** Pares etiqueta / valor en columnas, con una nota opcional bajo el valor. */
function grilla(doc: Doc, items: { etiqueta: string; valor: string; nota?: string; color?: string | undefined }[], columnas = 3): void {
  const ancho = ANCHO / columnas;
  for (let i = 0; i < items.length; i += columnas) {
    asegurar(doc, 40);
    const y = doc.y;
    items.slice(i, i + columnas).forEach((item, k) => {
      const x = MARGEN + k * ancho;
      doc.font('Helvetica').fontSize(8).fillColor(COLOR.suave).text(item.etiqueta, x, y, { width: ancho - 8 });
      doc.font('Helvetica-Bold').fontSize(11).fillColor(item.color ?? COLOR.texto).text(item.valor, x, y + 11, { width: ancho - 8 });
      if (item.nota) doc.font('Helvetica').fontSize(7.5).fillColor(COLOR.suave).text(item.nota, x, y + 25, { width: ancho - 8 });
    });
    doc.y = y + 38;
  }
}

function cabecera(doc: Doc, c: InformeCliente): void {
  const { fuerte, suave } = COLOR_ESTADO[c.estado];
  doc.font('Helvetica').fontSize(8).fillColor(COLOR.suave).text('INFORME PARA EL PRESTAMISTA', MARGEN, MARGEN, { characterSpacing: 0.6 });
  doc.font('Helvetica-Bold').fontSize(20).fillColor(COLOR.texto).text(c.nombre, MARGEN, doc.y + 2);
  doc.font('Helvetica').fontSize(10).fillColor(COLOR.suave).text(`${etiquetaRubro(c.rubro)} · Corte al ${formatearFechaLarga(c.fechaCorte)}`);
  const y = doc.y + 10;
  doc.rect(MARGEN, y, ANCHO, 40).fill(suave);
  doc.rect(MARGEN, y, 5, 40).fill(fuerte);
  doc.font('Helvetica-Bold').fontSize(16).fillColor(fuerte).text(etiquetaEstado(c.estado).toUpperCase(), MARGEN + 18, y + 12, { width: 110 });
  doc.font('Helvetica').fontSize(10).fillColor(COLOR.texto).text(fraseEstado(c.alertas), MARGEN + 130, y + 15, { width: ANCHO - 140 });
  doc.y = y + 48;
}

function alertas(doc: Doc, c: InformeCliente): void {
  titulo(doc, 'Alertas', String(c.alertas.length));
  if (c.alertas.length === 0) return parrafo(doc, 'Sin alertas activas.', { suave: true });
  for (const a of c.alertas) {
    const { titulo: nombre, detalle } = explicarAlerta(a);
    parrafo(doc, `${nombre} (${etiquetaEstado(a.severidad)})`, { negrita: true, color: COLOR_ESTADO[a.severidad].fuerte });
    for (const linea of detalle) parrafo(doc, linea);
    doc.moveDown(0.3);
  }
}

function renovacion(doc: Doc, c: InformeCliente): void {
  const r = c.renovacion;
  titulo(doc, 'Renovación');
  if (r.fechaElegible === null) return parrafo(doc, 'Sin préstamo: no hay nada que renovar.', { suave: true });
  const [texto, detalle] = r.candidato
    ? ['Candidato a renovar', 'Puede volver a aplicar y no tiene alertas: conviene llamarlo para ofrecerle un préstamo.']
    : r.yaElegible
      ? ['Puede aplicar, no recomendado', `Tiene alertas activas: ${r.motivos.map(etiquetaTipoAlerta).join(', ')}.`]
      : ['Todavía no puede volver a aplicar', `Cruza el ${r.umbralPct}% pagado el ${formatearFechaLarga(r.fechaElegible)}.`];
  parrafo(doc, texto, { negrita: true });
  parrafo(doc, detalle, { suave: true });
  doc.moveDown(0.4);
  grilla(doc, [
    { etiqueta: 'Pagado del total', valor: formatearPorcentaje(r.fraccionPagada), nota: `umbral ${r.umbralPct}% = ${formatearCentavos(r.montoUmbral)}` },
    { etiqueta: r.yaElegible ? 'Puede aplicar desde' : 'Podrá aplicar desde', valor: formatearFechaLarga(r.fechaElegible) },
  ]);
}

function grafico(doc: Doc, serie: InformeCliente['serie']): void {
  const alto = 100;
  const izq = 52;
  asegurar(doc, alto + 40);
  const arriba = doc.y + 4;
  const tope = maximoDelEje(Math.max(0, ...serie.map((p) => p.caja + p.web)));
  const y = (v: number) => arriba + alto * (1 - v / tope);
  const paso = (ANCHO - izq) / serie.length;
  for (const marca of [0, tope / 2, tope]) {
    doc.moveTo(MARGEN + izq, y(marca)).lineTo(MARGEN + ANCHO, y(marca)).lineWidth(0.5).strokeColor(COLOR.borde).stroke();
    doc.font('Helvetica').fontSize(7).fillColor(COLOR.suave).text(formatearCentavos(Math.round(marca)), MARGEN, y(marca) - 3, { width: izq - 6, align: 'right' });
  }
  serie.forEach((p, i) => {
    const x = MARGEN + izq + i * paso;
    doc.rect(x, y(p.caja), Math.max(0.8, paso - 0.6), y(0) - y(p.caja)).fill(COLOR.caja);
    doc.rect(x, y(p.caja + p.web), Math.max(0.8, paso - 0.6), y(p.caja) - y(p.caja + p.web)).fill(COLOR.web);
  });
  // Promedio móvil encima de las barras.
  const medias = promedioMovil(serie, VENTANA_PROMEDIO);
  let trazando = false;
  medias.forEach((m, i) => {
    if (m === null) return;
    const px = MARGEN + izq + (i + 0.5) * paso;
    if (trazando) doc.lineTo(px, y(m)); else doc.moveTo(px, y(m));
    trazando = true;
  });
  doc.lineWidth(1.2).lineJoin('round').strokeColor(COLOR.promedio).stroke();
  const fechas = [serie[0]!, serie[Math.floor(serie.length / 2)]!, serie[serie.length - 1]!].map((p) => formatearFechaLarga(p.fecha));
  const yf = arriba + alto + 4;
  doc.font('Helvetica').fontSize(7).fillColor(COLOR.suave);
  doc.text(fechas[0]!, MARGEN + izq, yf, { width: 120, lineBreak: false });
  doc.text(fechas[1]!, MARGEN + izq + (ANCHO - izq) / 2 - 60, yf, { width: 120, align: 'center', lineBreak: false });
  doc.text(fechas[2]!, MARGEN + ANCHO - 120, yf, { width: 120, align: 'right', lineBreak: false });
  // Leyenda con los totales de cada canal y la línea del promedio.
  const totales = totalesPorCanal(serie);
  const yl = yf + 14;
  const caja = `Caja ${formatearCentavos(totales.caja)}`;
  const web = `Web ${formatearCentavos(totales.web)}`;
  const anchoDe = (t: string) => doc.widthOfString(t);
  doc.font('Helvetica').fontSize(7.5);
  let x = MARGEN + izq;
  doc.circle(x + 3.5, yl + 3.5, 3.5).fill(COLOR.caja);
  doc.fillColor(COLOR.suave).text(caja, x + 11, yl, { lineBreak: false });
  x += 11 + anchoDe(caja) + 16;
  doc.circle(x + 3.5, yl + 3.5, 3.5).fill(COLOR.web);
  doc.fillColor(COLOR.suave).text(web, x + 11, yl, { lineBreak: false });
  x += 11 + anchoDe(web) + 16;
  doc.moveTo(x, yl + 3.5).lineTo(x + 12, yl + 3.5).lineWidth(1.4).strokeColor(COLOR.promedio).stroke();
  doc.fillColor(COLOR.suave).text(`Promedio de ${VENTANA_PROMEDIO} días`, x + 17, yl, { lineBreak: false });
  doc.y = yf + 30;
}

function ventas(doc: Doc, c: InformeCliente): void {
  titulo(doc, 'Ventas');
  grilla(doc, [
    { etiqueta: 'Últimos 7 días', valor: formatearCentavos(c.ventas.d7) },
    { etiqueta: 'Últimos 30 días', valor: formatearCentavos(c.ventas.d30), nota: `${formatearVariacion(c.variacion30d)} vs 30 previos` },
    { etiqueta: 'Últimos 90 días', valor: formatearCentavos(c.ventas.d90) },
    { etiqueta: 'Ticket promedio', valor: c.ticketPromedio === null ? '—' : formatearCentavos(c.ticketPromedio) },
    { etiqueta: 'Cobertura de cuota', valor: formatearCobertura(c.cobertura) },
    { etiqueta: 'Mejor / peor día', valor: c.mejorPeorDia ? `${nombreDia(c.mejorPeorDia.mejor.dia)} / ${nombreDia(c.mejorPeorDia.peor.dia)}` : '—' },
  ]);
  grafico(doc, c.serie);
}

function medios(doc: Doc, c: InformeCliente): void {
  titulo(doc, 'Medios de pago y producto', '90 días');
  if (c.mezclaMedios === null || c.montosMedios === null || c.productoTop === null) return parrafo(doc, 'Sin ventas.', { suave: true });
  const { mezclaMedios: mezcla, montosMedios: montos } = c;
  const lista = [
    { clave: 'efectivo', etiqueta: 'Efectivo' },
    { clave: 'tarjeta', etiqueta: 'Tarjeta' },
    { clave: 'online', etiqueta: 'Online' },
  ] as const;
  // Barra de segmentos proporcional a los montos, con la paleta de la pantalla.
  asegurar(doc, 80);
  const total = lista.reduce((s, m) => s + montos[m.clave], 0);
  const y = doc.y + 2;
  const huecos = lista.filter((m) => montos[m.clave] > 0).length - 1;
  let x = MARGEN;
  for (const m of lista) {
    if (montos[m.clave] === 0) continue;
    const ancho = ((ANCHO - 3 * huecos) * montos[m.clave]) / total;
    doc.roundedRect(x, y, ancho, 8, 3).fill(COLOR.medio[m.clave]);
    x += ancho + 3;
  }
  doc.y = y + 16;
  grilla(doc, lista.map((m) => ({
    etiqueta: `${m.etiqueta} · ${formatearPorcentaje(mezcla[m.clave])}`, valor: formatearCentavos(montos[m.clave]), color: COLOR.texto,
  })));
  grilla(doc, [{
    etiqueta: 'Producto más vendido', valor: c.productoTop.producto,
    nota: `${formatearPorcentaje(c.productoTop.participacion)} de las ventas · ${formatearCentavos(c.productoTop.monto)}`,
  }], 1);
}

function prestamo(doc: Doc, c: InformeCliente): void {
  const p = c.estadoPrestamo;
  asegurar(doc, 150); // el préstamo no se parte entre páginas
  titulo(doc, 'Préstamo');
  grilla(doc, [
    { etiqueta: 'Otorgado', valor: formatearCentavos(p.montoOtorgado), nota: `el ${formatearFechaLarga(p.fechaOtorgado)}` },
    { etiqueta: 'Total a pagar', valor: formatearCentavos(p.totalAPagar) },
    { etiqueta: 'Cuota semanal', valor: formatearCentavos(p.cuotaSemanal) },
    { etiqueta: 'Pagado', valor: formatearCentavos(p.pagado) },
    { etiqueta: 'Saldo', valor: formatearCentavos(p.saldo) },
    { etiqueta: p.saldado ? 'Saldado el' : 'Fecha de saldo', valor: p.fechaSaldo ? formatearFechaLarga(p.fechaSaldo) : '—' },
    { etiqueta: 'Cuotas pagadas', valor: `${p.cuotasPagadas} de ${p.cuotasTotales}` },
    { etiqueta: 'Cuotas atrasadas', valor: String(p.cuotasAtrasadas), color: p.cuotasAtrasadas > 0 ? COLOR_ESTADO.riesgo.fuerte : undefined },
    { etiqueta: 'Próximo pago', valor: p.proximoPago ? formatearFechaLarga(p.proximoPago) : 'Sin cuotas pendientes' },
  ]);
}

function estimaciones(doc: Doc, p: InformeCliente['proyeccion']): void {
  titulo(doc, 'Estimaciones');
  if (p === null) return parrafo(doc, 'Faltan datos: se necesitan 4 semanas completas de ventas para estimar.', { suave: true });
  grilla(doc, [
    { etiqueta: 'Ventas por semana (estimadas)', valor: formatearCentavos(p.ventasSemanales.central), nota: `rango ${formatearCentavos(p.ventasSemanales.bajo)} a ${formatearCentavos(p.ventasSemanales.alto)}` },
    { etiqueta: `Próximas ${p.semanasProyectadas} semanas (estimadas)`, valor: formatearCentavos(p.ventasSemanales.central * p.semanasProyectadas) },
    { etiqueta: 'Cobertura de cuota estimada', valor: formatearCobertura(p.cobertura.central), nota: etiquetaEstado(p.estadoCentral), color: COLOR_ESTADO[p.estadoCentral].fuerte },
  ]);
  grilla(doc, [
    { etiqueta: 'Cobertura en la peor semana', valor: formatearCobertura(p.cobertura.bajo), nota: `${etiquetaEstado(p.estadoBajo)} · mejor semana ${formatearCobertura(p.cobertura.alto)}`, color: COLOR_ESTADO[p.estadoBajo].fuerte },
  ]);
  parrafo(doc, 'Estimación, no una garantía: promedio de las últimas 4 semanas con más peso en las recientes (4-3-2-1); el rango es la peor y la mejor de las últimas 8. No considera tendencia, estacionalidad ni feriados.', { suave: true });
}

function celdaConciliacion(c: Comparacion): { texto: string; color: string } {
  const faltante = c.marcada && c.faltante !== null ? `\nfaltó ${formatearPorcentaje(c.faltante)}` : '';
  return { texto: `${formatearCentavos(c.depositado)} de ${formatearCentavos(c.esperado)}${faltante}`, color: c.marcada ? COLOR_ESTADO.riesgo.fuerte : COLOR.texto };
}

function conciliacion(doc: Doc, c: InformeCliente['conciliacion']): void {
  titulo(doc, 'Conciliación', `depositado de lo esperado, últimas ${c.semanas.length} semanas cerradas`);
  const columnas = [{ x: 0, ancho: 78 }, { x: 78, ancho: 120 }, { x: 198, ancho: 120 }, { x: 318, ancho: 120 }, { x: 438, ancho: 77 }];
  if (c.semanas.length > 0) {
    asegurar(doc, 24);
    const y0 = doc.y;
    ['Semana del', 'Efectivo', 'Tarjetas', 'Total', 'Estado'].forEach((t, i) => {
      doc.font('Helvetica').fontSize(8).fillColor(COLOR.suave).text(t, MARGEN + columnas[i]!.x, y0, { width: columnas[i]!.ancho - 6 });
    });
    doc.y = y0 + 14;
  }
  for (const s of c.semanas) {
    asegurar(doc, 20);
    const y = doc.y;
    doc.moveTo(MARGEN, y - 2).lineTo(MARGEN + ANCHO, y - 2).lineWidth(0.5).strokeColor(COLOR.borde).stroke();
    doc.font('Helvetica').fontSize(8).fillColor(COLOR.texto).text(formatearFechaLarga(s.lunes), MARGEN, y, { width: 72 });
    [s.efectivo, s.tarjetas, s.total].forEach((cmp, i) => {
      const { texto, color } = celdaConciliacion(cmp);
      doc.font('Helvetica').fontSize(8).fillColor(color).text(texto, MARGEN + columnas[i + 1]!.x, y, { width: columnas[i + 1]!.ancho - 6 });
    });
    const marcada = semanaMarcada(s);
    doc.font('Helvetica-Bold').fontSize(8).fillColor(marcada ? COLOR_ESTADO.riesgo.fuerte : COLOR_ESTADO.ok.fuerte)
      .text(marcada ? 'Con diferencia' : 'Conciliada', MARGEN + columnas[4]!.x, y, { width: columnas[4]!.ancho });
    doc.y = y + 24;
  }
  doc.moveDown(0.4);
  parrafo(doc, `Pendiente de depositar, todavía sin vencer (no es una diferencia): efectivo ${formatearCentavos(c.pendiente.efectivo)}, tarjetas ${formatearCentavos(c.pendiente.tarjetas)}. En rojo, faltante de más de 5%. Diferencias menores a $1.00 se consideran iguales (redondeo de comisión).`, { suave: true });
}

/** Arma el informe de un comercio. `comprimir: false` deja el texto legible en el archivo (para los tests). */
export function generarInformePdf(c: InformeCliente, { comprimir = true }: { comprimir?: boolean } = {}): Promise<Uint8Array> {
  return new Promise((resolver, rechazar) => {
    const doc = new PDFDocument({
      size: 'A4', margin: MARGEN, compress: comprimir, bufferPages: true,
      info: { Title: `Informe ${c.nombre}`, Subject: `Corte al ${c.fechaCorte}` },
    });
    const partes: Buffer[] = [];
    doc.on('data', (parte: Buffer) => partes.push(parte));
    doc.on('end', () => resolver(new Uint8Array(Buffer.concat(partes))));
    doc.on('error', rechazar);

    cabecera(doc, c);
    alertas(doc, c);
    renovacion(doc, c);
    ventas(doc, c);
    medios(doc, c);
    prestamo(doc, c);
    estimaciones(doc, c.proyeccion);
    conciliacion(doc, c.conciliacion);
    doc.moveDown(0.8);
    parrafo(doc, `Informe al corte del ${formatearFechaLarga(c.fechaCorte)}. Los montos están en dólares. Las estimaciones no son una garantía. Datos de demostración.`, { suave: true });

    const total = doc.bufferedPageRange().count;
    for (let i = 0; i < total; i++) {
      doc.switchToPage(i);
      doc.page.margins.bottom = 0; // si no, escribir bajo el margen inferior abre una página nueva
      doc.font('Helvetica').fontSize(7).fillColor(COLOR.suave).text(`${c.nombre} · página ${i + 1} de ${total}`, MARGEN, BASE + 14, { width: ANCHO, align: 'right', lineBreak: false });
    }
    doc.end();
  });
}
