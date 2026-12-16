// Informe del comercio como PDF (PLAN sección 5, D41). Corre en el servidor y arma el archivo desde el
// `InformeCliente` plano: no depende del navegador ni de la pantalla. Los textos salen de core/formato.ts.

import { join } from 'node:path';
import PDFDocument from 'pdfkit';
import type { InformeCliente } from '../../core/informe.ts';
import type { Comparacion } from '../../core/conciliacion.ts';
import type { Estado } from '../../core/alertas.ts';
import {
  estadoCuotas, etiquetaEstado, etiquetaRubro, etiquetaTipoAlerta, explicarAlerta, filasConciliacion, formatearCentavos, formatearCobertura, formatearFechaLarga,
  formatearPorcentaje, formatearVariacion, fraseEstado, nombreDia, textoCuotas,
} from '../../core/formato.ts';
import { maximoDelEje, promedioMovil, totalesPorCanal } from '../../core/grafico.ts';
import { posicionEnRango } from '../../core/proyeccion.ts';
import { hayDiferencia, semanaMarcada, usaCripto } from '../../core/conciliacion.ts';
import { etiquetaSector, sectorDeRubro } from '../../core/sectores.ts';

export type Doc = InstanceType<typeof PDFDocument>;

const VENTANA_PROMEDIO = 7;

export const MARGEN = 40;
export const ANCHO = 595.28 - 2 * MARGEN;
export const BASE = 841.89 - MARGEN;
// La misma paleta que la pantalla (D46): índigo para caja y tarjeta, cian para web y online, fucsia para efectivo y azul pizarra para cripto (D84).
export const COLOR = {
  texto: '#1c1c1a', suave: '#6b6b66', borde: '#e3e3de', caja: '#4338ca', web: '#0891b2', promedio: '#1e1b4b',
  medio: { efectivo: '#c026d3', tarjeta: '#4338ca', online: '#0891b2', cripto: '#4b6584' },
};
export const COLOR_ESTADO: Record<Estado, { fuerte: string; suave: string }> = {
  ok: { fuerte: '#1f7a4d', suave: '#e6f3ec' },
  atencion: { fuerte: '#9a6700', suave: '#fbf0d9' },
  riesgo: { fuerte: '#b42318', suave: '#fbe6e4' },
};

export const nombreArchivoInforme = (clienteId: string, corte: string): string => `informe-${clienteId.replace(/[^A-Za-z0-9_-]/g, '_')}-${corte}.pdf`;

// Logo B2B de la versión para fondo claro (D93). Se lee del disco desde la raíz del proyecto, igual que las fuentes de pdfkit.
const LOGO = join(process.cwd(), 'public/fondos/logo-b2b-fondo-claro.png');
const ANCHO_LOGO = 64;
/** Ancho que le queda al texto del encabezado para no pisar el logo. */
export const ANCHO_CABECERA = ANCHO - ANCHO_LOGO - 16;

/** Arriba a la derecha de la primera página. No mueve el cursor del texto. */
export function logo(doc: Doc): void {
  const { x, y } = doc;
  doc.image(LOGO, MARGEN + ANCHO - ANCHO_LOGO, MARGEN, { width: ANCHO_LOGO });
  doc.x = x;
  doc.y = y;
}

/** Baja a una página nueva si lo que viene no entra. */
export function asegurar(doc: Doc, alto: number): void {
  if (doc.y + alto > BASE) doc.addPage();
}

export function titulo(doc: Doc, texto: string, aparte?: string): void {
  asegurar(doc, 60);
  doc.moveDown(0.8).font('Helvetica-Bold').fontSize(12).fillColor(COLOR.texto).text(texto, MARGEN, doc.y, { continued: aparte !== undefined });
  if (aparte !== undefined) doc.font('Helvetica').fontSize(9).fillColor(COLOR.suave).text(`  ${aparte}`);
  doc.moveDown(0.3);
}

export function parrafo(doc: Doc, texto: string, opciones: { suave?: boolean; negrita?: boolean; color?: string } = {}): void {
  asegurar(doc, 30);
  doc.font(opciones.negrita ? 'Helvetica-Bold' : 'Helvetica').fontSize(opciones.suave ? 8 : 10)
    .fillColor(opciones.color ?? (opciones.suave ? COLOR.suave : COLOR.texto)).text(texto, MARGEN, doc.y, { width: ANCHO });
}

/** Pares etiqueta / valor en columnas, con una nota opcional bajo el valor. */
export function grilla(doc: Doc, items: { etiqueta: string; valor: string; nota?: string; color?: string | undefined }[], columnas = 3): void {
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
  logo(doc);
  doc.font('Helvetica').fontSize(8).fillColor(COLOR.suave).text('INFORME PARA EL PRESTAMISTA', MARGEN, MARGEN, { characterSpacing: 0.6 });
  doc.font('Helvetica-Bold').fontSize(20).fillColor(COLOR.texto).text(c.nombre, MARGEN, doc.y + 2, { width: ANCHO_CABECERA });
  doc.font('Helvetica').fontSize(10).fillColor(COLOR.suave).text(`${etiquetaSector(sectorDeRubro(c.rubro))} · ${etiquetaRubro(c.rubro)} · Datos al ${formatearFechaLarga(c.fechaCorte)}`);
  const y = doc.y + 10;
  doc.rect(MARGEN, y, ANCHO, 40).fill(suave);
  doc.rect(MARGEN, y, 5, 40).fill(fuerte);
  doc.font('Helvetica-Bold').fontSize(16).fillColor(fuerte).text(etiquetaEstado(c.estado).toUpperCase(), MARGEN + 18, y + 12, { width: 110 });
  doc.font('Helvetica').fontSize(10).fillColor(COLOR.texto).text(fraseEstado(c.alertas), MARGEN + 130, y + 15, { width: ANCHO - 140 });
  doc.y = y + 48;
}

type Tono = Estado | 'neutro';
const COLOR_TONO: Record<Tono, { fuerte: string; suave: string; franja: string }> = {
  ok: { fuerte: '#1f7a4d', suave: '#eaf6ef', franja: '#1f7a4d' },
  atencion: { fuerte: '#855a00', suave: '#fdf5df', franja: '#d9a21b' },
  riesgo: { fuerte: '#b42318', suave: '#fdeeed', franja: '#b42318' },
  neutro: { fuerte: '#4d4d49', suave: '#f1f1ee', franja: '#8a8a84' },
};
const PAD = 12;

/** Tarjeta tintada con franja de 4 pt a la izquierda (D48). Devuelve la x y el ancho del contenido. */
function tarjeta(doc: Doc, tono: Tono, alto: number): { x: number; ancho: number; y: number } {
  asegurar(doc, alto + 8);
  const y = doc.y;
  doc.roundedRect(MARGEN, y, ANCHO, alto, 5).fill(COLOR_TONO[tono].suave);
  doc.rect(MARGEN, y, 4, alto).fill(COLOR_TONO[tono].franja);
  return { x: MARGEN + PAD + 4, ancho: ANCHO - 2 * PAD - 4, y };
}

function chip(doc: Doc, texto: string, xDer: number, y: number, tono: Tono): number {
  doc.font('Helvetica-Bold').fontSize(7.5);
  const ancho = doc.widthOfString(texto) + 14;
  doc.roundedRect(xDer - ancho, y, ancho, 13, 6.5).fillAndStroke('#ffffff', COLOR_TONO[tono].fuerte);
  doc.fillColor(COLOR_TONO[tono].fuerte).text(texto, xDer - ancho, y + 3.2, { width: ancho, align: 'center', lineBreak: false });
  return ancho;
}

/** Círculo con el glifo del estado: marca si está bien, signo de exclamación si no. */
function icono(doc: Doc, tono: Tono, x: number, y: number): void {
  const { fuerte } = COLOR_TONO[tono];
  doc.circle(x + 7, y + 7, 7).fill('#ffffff');
  if (tono === 'ok') {
    doc.moveTo(x + 3.5, y + 7.5).lineTo(x + 6.2, y + 10).lineTo(x + 10.8, y + 4.5).lineWidth(1.4).strokeColor(fuerte).stroke();
  } else {
    doc.font('Helvetica-Bold').fontSize(9).fillColor(fuerte).text(tono === 'neutro' ? 'i' : '!', x, y + 3, { width: 14, align: 'center', lineBreak: false });
  }
}

function cabeza(doc: Doc, tono: Tono, x: number, ancho: number, y: number, texto: string, etiqueta?: string): void {
  icono(doc, tono, x, y);
  doc.font('Helvetica-Bold').fontSize(10).fillColor(COLOR.texto).text(texto, x + 22, y + 2.5, { width: ancho - 22 - (etiqueta ? 70 : 0), lineBreak: false });
  if (etiqueta) chip(doc, etiqueta, x + ancho, y + 0.5, tono);
}

const COLUMNAS_TABLA = [0.34, 0.17, 0.17, 0.18, 0.14];

function tablaConciliacion(doc: Doc, alerta: Extract<InformeCliente['alertas'][number], { tipo: 'conciliacion' }>, x: number, ancho: number, y: number): void {
  const xs = COLUMNAS_TABLA.map((_, i) => x + COLUMNAS_TABLA.slice(0, i).reduce((t, v) => t + v * ancho, 0));
  const fila = (celdas: string[], yy: number, opciones: { negrita?: boolean; color?: string; fuerteDesde?: number }): void => {
    celdas.forEach((texto, i) => {
      const ancho_i = COLUMNAS_TABLA[i]! * ancho - 6;
      const fuerte = opciones.fuerteDesde !== undefined && i >= opciones.fuerteDesde;
      doc.font(opciones.negrita || fuerte ? 'Helvetica-Bold' : 'Helvetica').fontSize(8)
        .fillColor(fuerte ? COLOR_TONO.riesgo.fuerte : (opciones.color ?? COLOR.texto))
        .text(texto, xs[i]!, yy, { width: ancho_i, align: i === 0 ? 'left' : 'right', lineBreak: false });
    });
  };
  fila(['Semana', 'Depositado', 'Esperado', 'Faltante $', '%'], y, { color: COLOR.suave });
  filasConciliacion(alerta).forEach((f, i) => fila([`${f.semana} · ${f.origen}`, f.depositado, f.esperado, f.faltante, f.pct], y + 13 + i * 13, { fuerteDesde: 3 }));
}

function alertas(doc: Doc, c: InformeCliente): void {
  titulo(doc, 'Alertas', String(c.alertas.length));
  if (c.alertas.length === 0) {
    const { x, ancho, y } = tarjeta(doc, 'ok', 36);
    cabeza(doc, 'ok', x, ancho, y + 11, 'Sin alertas activas.');
    doc.y = y + 44;
    return;
  }
  for (const a of c.alertas) {
    const { titulo: nombre, detalle } = explicarAlerta(a);
    const ancho = ANCHO - 2 * PAD - 4;
    doc.font('Helvetica').fontSize(9);
    const cuerpo = a.tipo === 'conciliacion' ? 13 * (1 + filasConciliacion(a).length) : doc.heightOfString(detalle.join('\n'), { width: ancho - 22 });
    const alto = 2 * PAD + 20 + cuerpo;
    const { x, y } = tarjeta(doc, a.severidad, alto);
    cabeza(doc, a.severidad, x, ancho, y + PAD, nombre, etiquetaEstado(a.severidad));
    if (a.tipo === 'conciliacion') tablaConciliacion(doc, a, x, ancho, y + PAD + 22);
    else doc.font('Helvetica').fontSize(9).fillColor(COLOR.texto).text(detalle.join('\n'), x + 22, y + PAD + 22, { width: ancho - 22 });
    doc.y = y + alto + 8;
  }
}

function renovacion(doc: Doc, c: InformeCliente): void {
  const r = c.renovacion;
  titulo(doc, 'Renovación');
  if (r.fechaElegible === null) return parrafo(doc, 'Sin préstamo: no hay nada que renovar.', { suave: true });
  const [tono, texto, detalle, motivo]: [Tono, string, string, string] = r.candidato
    ? ['ok', 'Candidato a renovar', 'Puede volver a aplicar y no tiene alertas: conviene llamarlo para ofrecerle un préstamo.', '']
    : r.yaElegible
      ? ['atencion', 'Puede aplicar, no recomendado', 'Tiene alertas activas.', r.motivos.map(etiquetaTipoAlerta).join(', ')]
      : ['neutro', 'Todavía no puede volver a aplicar', `Cruza el ${r.umbralPct}% pagado el ${formatearFechaLarga(r.fechaElegible)}.`, ''];
  const alto = 2 * PAD + 20 + 14 + 26 + 8 + 38;
  const { x, ancho, y } = tarjeta(doc, tono, alto);
  cabeza(doc, tono, x, ancho, y + PAD, texto);
  doc.font('Helvetica').fontSize(9).fillColor(COLOR.texto).text(detalle, x + 22, y + PAD + 22, { width: ancho - 22, lineBreak: false });
  // Barra de progreso con la marca del umbral.
  const yb = y + PAD + 52;
  doc.roundedRect(x, yb, ancho, 7, 3.5).fill('#d9d9d4');
  if (r.fraccionPagada > 0) doc.roundedRect(x, yb, Math.max(7, ancho * r.fraccionPagada), 7, 3.5).fill(COLOR.caja);
  const xm = x + (ancho * r.umbralPct) / 100;
  doc.moveTo(xm, yb - 3).lineTo(xm, yb + 10).lineWidth(3).strokeColor('#ffffff').stroke();
  doc.moveTo(xm, yb - 3).lineTo(xm, yb + 10).lineWidth(1.4).strokeColor(COLOR.texto).stroke();
  doc.font('Helvetica-Bold').fontSize(7).fillColor(COLOR.texto).text(`${r.umbralPct}%`, xm - 15, yb - 11, { width: 30, align: 'center', lineBreak: false });
  // Casillas con etiqueta.
  const casillas: [string, string][] = [
    ['Pagado', `${formatearPorcentaje(r.fraccionPagada)} (umbral ${formatearCentavos(r.montoUmbral)})`],
    [r.yaElegible ? 'Puede aplicar desde' : 'Podrá aplicar desde', formatearFechaLarga(r.fechaElegible)],
    ...(motivo === '' ? [] : [['Motivo', motivo] as [string, string]]), // solo si agrega algo a la frase de arriba
  ];
  const w = (ancho - 6 * (casillas.length - 1)) / casillas.length;
  casillas.forEach(([etiqueta, valor], i) => {
    const xc = x + i * (w + 6);
    doc.roundedRect(xc, yb + 16, w, 34, 4).fill('#ffffff');
    doc.font('Helvetica').fontSize(7).fillColor(COLOR.suave).text(etiqueta, xc + 6, yb + 21, { width: w - 12, lineBreak: false });
    doc.font('Helvetica-Bold').fontSize(8).fillColor(i === 2 ? COLOR_TONO[tono].fuerte : COLOR.texto).text(valor, xc + 6, yb + 32, { width: w - 12, height: 16, ellipsis: true });
  });
  doc.y = y + alto + 8;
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
  const lista = ([
    { clave: 'efectivo', etiqueta: 'Efectivo' },
    { clave: 'tarjeta', etiqueta: 'Tarjeta' },
    { clave: 'online', etiqueta: 'Online' },
    { clave: 'cripto', etiqueta: 'Cripto (USDC/USDT)' },
  ] as const).filter((m) => m.clave !== 'cripto' || montos.cripto > 0);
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
  })), lista.length === 4 ? 4 : 3);
  grilla(doc, [{
    etiqueta: 'Producto más vendido', valor: c.productoTop.producto,
    nota: `${formatearPorcentaje(c.productoTop.participacion)} de las ventas · ${formatearCentavos(c.productoTop.monto)}`,
  }], 1);
}

function prestamo(doc: Doc, c: InformeCliente): void {
  const p = c.estadoPrestamo;
  asegurar(doc, 210); // el préstamo no se parte entre páginas
  titulo(doc, 'Préstamo');
  // Chip de cuotas y avance: "13 de 35 cuotas" sobre la barra de progreso (D49).
  const cuotas = estadoCuotas(p.cuotasAtrasadas);
  const fraccion = p.totalAPagar > 0 ? Math.min(1, p.pagado / p.totalAPagar) : 0;
  const y0 = doc.y;
  const anchoChip = chip(doc, cuotas.texto, MARGEN + ANCHO, y0, cuotas.estado);
  doc.font('Helvetica-Bold').fontSize(9).fillColor(COLOR.texto).text(textoCuotas(p.cuotasPagadas, p.cuotasTotales), MARGEN, y0 + 2, { width: ANCHO - anchoChip - 10, lineBreak: false });
  doc.font('Helvetica').fontSize(8).fillColor(COLOR.suave).text(`${formatearCentavos(p.pagado)} pagado (${formatearPorcentaje(fraccion)})`, MARGEN, y0 + 3, { width: ANCHO - anchoChip - 10, align: 'right', lineBreak: false });
  const yb = y0 + 20;
  doc.roundedRect(MARGEN, yb, ANCHO, 7, 3.5).fill('#d9d9d4');
  if (fraccion > 0) doc.roundedRect(MARGEN, yb, Math.max(7, ANCHO * fraccion), 7, 3.5).fill(COLOR.caja);
  // Saldo y próximo pago, más grandes, en casillas suaves.
  const yc = yb + 18;
  const w = (ANCHO - 8) / 2;
  const grandes: [string, string][] = [['Saldo', formatearCentavos(p.saldo)], ['Próximo pago', p.proximoPago ? formatearFechaLarga(p.proximoPago) : 'Sin cuotas pendientes']];
  grandes.forEach(([etiqueta, valor], i) => {
    const x = MARGEN + i * (w + 8);
    doc.roundedRect(x, yc, w, 46, 5).fill('#eef0ff');
    doc.font('Helvetica').fontSize(8).fillColor(COLOR.suave).text(etiqueta, x + 12, yc + 8, { width: w - 24, lineBreak: false });
    doc.font('Helvetica-Bold').fontSize(17).fillColor(COLOR.texto).text(valor, x + 12, yc + 21, { width: w - 24, lineBreak: false });
  });
  doc.y = yc + 56;
  grilla(doc, [
    { etiqueta: 'Otorgado', valor: formatearCentavos(p.montoOtorgado), nota: `el ${formatearFechaLarga(p.fechaOtorgado)}` },
    { etiqueta: 'Total a pagar', valor: formatearCentavos(p.totalAPagar) },
    { etiqueta: 'Cuota semanal', valor: formatearCentavos(p.cuotaSemanal) },
    { etiqueta: 'Pagado', valor: formatearCentavos(p.pagado) },
    { etiqueta: p.saldado ? 'Saldado el' : 'Fecha de saldo', valor: p.fechaSaldo ? formatearFechaLarga(p.fechaSaldo) : '—' },
  ]);
}

function estimaciones(doc: Doc, p: InformeCliente['proyeccion']): void {
  asegurar(doc, 230); // la tarjeta de estimaciones no se parte entre páginas
  titulo(doc, 'Estimaciones');
  if (p === null) return parrafo(doc, 'Faltan datos: se necesitan 4 semanas completas de ventas para estimar.', { suave: true });
  const { bajo, central, alto } = p.ventasSemanales;
  // Cuatro casillas 2 x 2; las coberturas llevan el chip de estado.
  const w = (ANCHO - 8) / 2;
  const casillas: { etiqueta: string; valor: string; estado?: Estado; nota?: string }[] = [
    { etiqueta: 'Ventas por semana (estimadas)', valor: formatearCentavos(central) },
    { etiqueta: `Próximas ${p.semanasProyectadas} semanas (estimadas)`, valor: formatearCentavos(central * p.semanasProyectadas) },
    { etiqueta: 'Cobertura de cuota estimada', valor: formatearCobertura(p.cobertura.central), estado: p.estadoCentral },
    { etiqueta: 'Cobertura en la peor semana', valor: formatearCobertura(p.cobertura.bajo), estado: p.estadoBajo, nota: `Mejor semana ${formatearCobertura(p.cobertura.alto)}` },
  ];
  const y0 = doc.y;
  casillas.forEach((k, i) => {
    const x = MARGEN + (i % 2) * (w + 8);
    const y = y0 + Math.floor(i / 2) * 50;
    doc.roundedRect(x, y, w, 44, 5).fill('#f3f3ef');
    doc.font('Helvetica').fontSize(8).fillColor(COLOR.suave).text(k.etiqueta, x + 10, y + 7, { width: w - 20, lineBreak: false });
    doc.font('Helvetica-Bold').fontSize(13).fillColor(COLOR.texto).text(k.valor, x + 10, y + 20, { lineBreak: false });
    if (k.estado) chip(doc, etiquetaEstado(k.estado), x + 10 + doc.widthOfString(k.valor) + 8 + doc.font('Helvetica-Bold').fontSize(7.5).widthOfString(etiquetaEstado(k.estado)) + 14, y + 21, k.estado);
    if (k.nota) doc.font('Helvetica').fontSize(7.5).fillColor(COLOR.suave).text(k.nota, x + w - 90, y + 24, { width: 80, align: 'right', lineBreak: false });
  });
  // Mini barra del rango: la peor semana, la estimada y la mejor.
  const yr = y0 + 108;
  doc.roundedRect(MARGEN, yr, ANCHO, 52, 5).fill('#f3f3ef');
  const xb = MARGEN + 16;
  const wb = ANCHO - 32;
  const yb = yr + 14;
  doc.roundedRect(xb, yb, wb, 5, 2.5).fill('#c4c4be');
  const punto = (x: number, color: string, radio: number): void => {
    doc.circle(x, yb + 2.5, radio + 1.5).fill('#ffffff');
    doc.circle(x, yb + 2.5, radio).fill(color);
  };
  punto(xb, '#a15c00', 4);
  punto(xb + wb, COLOR_TONO.ok.fuerte, 4);
  punto(xb + wb * posicionEnRango(bajo, central, alto), COLOR.caja, 5.5);
  const dato = (etiqueta: string, valor: string, alineacion: 'left' | 'center' | 'right'): void => {
    const ancho = ANCHO / 3 - 12;
    const x = alineacion === 'left' ? xb - 6 : alineacion === 'center' ? MARGEN + ANCHO / 2 - ancho / 2 : MARGEN + ANCHO - 10 - ancho;
    doc.font('Helvetica').fontSize(7.5).fillColor(COLOR.suave).text(etiqueta, x, yr + 26, { width: ancho, align: alineacion, lineBreak: false });
    doc.font('Helvetica-Bold').fontSize(10).fillColor(COLOR.texto).text(valor, x, yr + 36, { width: ancho, align: alineacion, lineBreak: false });
  };
  dato('Peor semana', formatearCentavos(bajo), 'left');
  dato('Estimada', formatearCentavos(central), 'center');
  dato('Mejor semana', formatearCentavos(alto), 'right');
  // Nota en una caja de información al pie.
  const nota = 'Estimación, no una garantía: promedio de las últimas 4 semanas con más peso en las recientes (4-3-2-1); el rango es la peor y la mejor de las últimas 8. No considera tendencia, estacionalidad ni feriados.';
  const yn = yr + 62;
  doc.font('Helvetica').fontSize(7.5);
  const altoNota = doc.heightOfString(nota, { width: ANCHO - 44 }) + 14;
  doc.roundedRect(MARGEN, yn, ANCHO, altoNota, 5).fillAndStroke('#eef2fb', '#d3def5');
  doc.circle(MARGEN + 15, yn + altoNota / 2, 6).lineWidth(1).strokeColor('#2f5bb7').stroke();
  doc.font('Helvetica-Bold').fontSize(8).fillColor('#2f5bb7').text('i', MARGEN + 9, yn + altoNota / 2 - 3.5, { width: 12, align: 'center', lineBreak: false });
  doc.font('Helvetica').fontSize(7.5).fillColor('#33415c').text(nota, MARGEN + 30, yn + 7, { width: ANCHO - 44 });
  doc.y = yn + altoNota + 8;
}

function celdaConciliacion(c: Comparacion): { texto: string; color: string } {
  const faltante = c.marcada && c.faltante !== null ? `\nfaltó ${formatearPorcentaje(c.faltante)}` : '';
  const esperado = hayDiferencia(c) ? ` de ${formatearCentavos(c.esperado)}` : '';
  return { texto: `${formatearCentavos(c.depositado)}${esperado}${faltante}`, color: c.marcada ? COLOR_ESTADO.riesgo.fuerte : COLOR.texto };
}

function conciliacion(doc: Doc, c: InformeCliente['conciliacion']): void {
  titulo(doc, 'Conciliación', `depositado de lo esperado, últimas ${c.semanas.length} semanas cerradas`);
  // Con cripto (D84) hay una columna más: Cripto va entre Tarjetas y Total.
  const cripto = usaCripto(c);
  const columnas = cripto
    ? [{ x: 0, ancho: 70 }, { x: 70, ancho: 92 }, { x: 162, ancho: 92 }, { x: 254, ancho: 92 }, { x: 346, ancho: 92 }, { x: 438, ancho: 77 }]
    : [{ x: 0, ancho: 78 }, { x: 78, ancho: 120 }, { x: 198, ancho: 120 }, { x: 318, ancho: 120 }, { x: 438, ancho: 77 }];
  const iEstado = columnas.length - 1;
  if (c.semanas.length > 0) {
    asegurar(doc, 24);
    const y0 = doc.y;
    (cripto ? ['Semana del', 'Efectivo', 'Tarjetas', 'Cripto', 'Total', 'Estado'] : ['Semana del', 'Efectivo', 'Tarjetas', 'Total', 'Estado']).forEach((t, i) => {
      doc.font('Helvetica').fontSize(8).fillColor(COLOR.suave).text(t, MARGEN + columnas[i]!.x, y0, { width: columnas[i]!.ancho - 6 });
    });
    doc.y = y0 + 14;
  }
  for (const s of c.semanas) {
    asegurar(doc, 20);
    const y = doc.y;
    doc.moveTo(MARGEN, y - 2).lineTo(MARGEN + ANCHO, y - 2).lineWidth(0.5).strokeColor(COLOR.borde).stroke();
    doc.font('Helvetica').fontSize(8).fillColor(COLOR.texto).text(formatearFechaLarga(s.lunes), MARGEN, y, { width: 72 });
    (cripto ? [s.efectivo, s.tarjetas, s.cripto, s.total] : [s.efectivo, s.tarjetas, s.total]).forEach((cmp, i) => {
      const { texto, color } = celdaConciliacion(cmp);
      doc.font('Helvetica').fontSize(8).fillColor(color).text(texto, MARGEN + columnas[i + 1]!.x, y, { width: columnas[i + 1]!.ancho - 6 });
    });
    const marcada = semanaMarcada(s);
    doc.font('Helvetica-Bold').fontSize(8).fillColor(marcada ? COLOR_ESTADO.riesgo.fuerte : COLOR_ESTADO.ok.fuerte)
      .text(marcada ? 'Con diferencia' : 'Conciliada', MARGEN + columnas[iEstado]!.x, y, { width: columnas[iEstado]!.ancho });
    doc.y = y + 24;
  }
  doc.moveDown(0.4);
  parrafo(doc, `Pendiente de depositar, todavía sin vencer (no es una diferencia): efectivo ${formatearCentavos(c.pendiente.efectivo)}, tarjetas ${formatearCentavos(c.pendiente.tarjetas)}. En rojo, faltante de más de 5%. Diferencias menores a $1.00 se consideran iguales (redondeo de comisión).${cripto ? ' Cripto (simulado): no se espera en el banco; se compara lo vendido en USDC/USDT con lo recibido en la billetera del comercio, y el Total es solo de banco.' : ''}`, { suave: true });
}

/** Arma el informe de un comercio. `comprimir: false` deja el texto legible en el archivo (para los tests). */
export function generarInformePdf(c: InformeCliente, { comprimir = true }: { comprimir?: boolean } = {}): Promise<Uint8Array> {
  return new Promise((resolver, rechazar) => {
    const doc = new PDFDocument({
      size: 'A4', margin: MARGEN, compress: comprimir, bufferPages: true,
      info: { Title: `Informe ${c.nombre}`, Subject: `Datos al ${c.fechaCorte}` },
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
    parrafo(doc, `Informe con datos al ${formatearFechaLarga(c.fechaCorte)}. Los montos están en dólares. Las estimaciones no son una garantía. Datos de demostración.`, { suave: true });

    const total = doc.bufferedPageRange().count;
    for (let i = 0; i < total; i++) {
      doc.switchToPage(i);
      doc.page.margins.bottom = 0; // si no, escribir bajo el margen inferior abre una página nueva
      doc.font('Helvetica').fontSize(7).fillColor(COLOR.suave).text(`${c.nombre} · página ${i + 1} de ${total}`, MARGEN, BASE + 14, { width: ANCHO, align: 'right', lineBreak: false });
    }
    doc.end();
  });
}
