// Resumen mensual para el CLIENTE (el comercio) como PDF (D63). Solo recibe un `InformeParaCliente`, la lista blanca de
// core/informeParaCliente.ts: el tipo no tiene estado, alertas, conciliación, cobertura ni renovación, así que este
// archivo no puede imprimirlos. Corre en el servidor y reusa el estilo del informe (informePdf.ts).

import PDFDocument from 'pdfkit';
import type { InformeParaCliente } from '../../core/informeParaCliente.ts';
import { formatearCentavos, formatearFechaLarga, formatearVariacion } from '../../core/formato.ts';
import { ANCHO, ANCHO_CABECERA, BASE, COLOR, grilla, logo, MARGEN, parrafo, titulo } from './informePdf.ts';

export const nombreArchivoInformeCliente = (clienteId: string, mes: string): string =>
  `resumen-${clienteId.replace(/[^A-Za-z0-9_-]/g, '_')}-${mes}.pdf`;

export function generarInformeClientePdf(i: InformeParaCliente, { comprimir = true }: { comprimir?: boolean } = {}): Promise<Uint8Array> {
  return new Promise((resolver, rechazar) => {
    const doc = new PDFDocument({ size: 'A4', margin: MARGEN, compress: comprimir, info: { Title: `Resumen de ${i.etiquetaMes} · ${i.comercio}` } });
    const partes: Buffer[] = [];
    doc.on('data', (parte: Buffer) => partes.push(parte));
    doc.on('end', () => resolver(new Uint8Array(Buffer.concat(partes))));
    doc.on('error', rechazar);

    logo(doc);
    doc.font('Helvetica').fontSize(8).fillColor(COLOR.suave).text('TU RESUMEN MENSUAL', MARGEN, MARGEN, { characterSpacing: 0.6 });
    doc.font('Helvetica-Bold').fontSize(20).fillColor(COLOR.texto).text(i.comercio, MARGEN, doc.y + 2, { width: ANCHO_CABECERA });
    doc.font('Helvetica').fontSize(10).fillColor(COLOR.suave).text(`${i.etiquetaMes}${i.parcial ? ' (en lo que va del mes)' : ''}`);

    titulo(doc, 'Ventas del mes');
    grilla(doc, [
      { etiqueta: 'Ventas del mes', valor: formatearCentavos(i.ventas.total), ...(i.ventas.variacion === null ? {} : { nota: `${formatearVariacion(i.ventas.variacion)} frente al mes anterior` }) },
      { etiqueta: 'Producto más vendido', valor: i.productoTop?.producto ?? 'Sin dato', ...(i.productoTop === null ? {} : { nota: formatearCentavos(i.productoTop.monto) }) },
    ], 2);

    titulo(doc, 'Medios de pago');
    grilla(doc, [
      { etiqueta: 'Efectivo', valor: formatearCentavos(i.mediosDePago.efectivo) },
      { etiqueta: 'Tarjeta', valor: formatearCentavos(i.mediosDePago.tarjeta) },
      { etiqueta: 'Pago en línea', valor: formatearCentavos(i.mediosDePago.online) },
      ...(i.mediosDePago.cripto > 0 ? [{ etiqueta: 'Cripto (USDC/USDT)', valor: formatearCentavos(i.mediosDePago.cripto) }] : []),
    ], i.mediosDePago.cripto > 0 ? 4 : 3);

    titulo(doc, 'Tu préstamo', `al ${formatearFechaLarga(i.alCorte)}`);
    grilla(doc, [
      { etiqueta: 'Pagos realizados este mes', valor: formatearCentavos(i.pagosRealizados.monto), nota: i.pagosRealizados.cantidad === 1 ? '1 cuota' : `${i.pagosRealizados.cantidad} cuotas` },
      { etiqueta: 'Saldo del préstamo', valor: i.saldo === 0 ? 'Saldado' : formatearCentavos(i.saldo) },
      { etiqueta: 'Próxima cuota', valor: i.proximaCuota === null ? 'Sin cuotas pendientes' : formatearCentavos(i.proximaCuota.monto), ...(i.proximaCuota === null ? {} : { nota: formatearFechaLarga(i.proximaCuota.fecha) }) },
      { etiqueta: 'Fecha estimada de saldo', valor: i.fechaEstimadaSaldo === null ? 'Sin dato' : formatearFechaLarga(i.fechaEstimadaSaldo) },
    ], 3);

    doc.moveDown(0.8);
    parrafo(doc, 'La fecha estimada de saldo supone que las cuotas siguen pagándose a tiempo. Datos de demostración.', { suave: true });
    doc.font('Helvetica').fontSize(7).fillColor(COLOR.suave).text(i.comercio, MARGEN, BASE + 14, { width: ANCHO, align: 'right', lineBreak: false });
    doc.end();
  });
}
