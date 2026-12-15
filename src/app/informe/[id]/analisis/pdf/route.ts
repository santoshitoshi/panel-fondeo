import { analizarMes } from '../../../../../ui/datos/cargarCartera.ts';
import { carteraDeLaPeticion } from '../../../../../ui/datos/carteraDeLaPeticion.ts';
import { generarAnalisisPdf, nombreArchivoAnalisis } from '../../../../../ui/pdf/analisisPdf.ts';
import { HORIZONTES, proyectarHorizonte } from '../../../../../core/proyeccion.ts';

export const dynamic = 'force-dynamic';

/** Descarga del análisis del comercio (mes y horizonte elegidos en el panel Informe IA) como PDF (D62). */
export async function GET(pedido: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await params;
  const consulta = new URL(pedido.url).searchParams;
  const { clientes } = await carteraDeLaPeticion();
  const informe = clientes.find((c) => c.clienteId === id);
  if (!informe) return new Response('Comercio no encontrado', { status: 404 });

  const mes = consulta.get('mes') ?? informe.meses.at(-1)?.mes;
  if (mes === undefined || !informe.meses.some((m) => m.mes === mes)) return new Response('Mes sin datos', { status: 400 });
  const pedidos = Number(consulta.get('dias'));
  const dias = HORIZONTES.find((h) => h === pedidos) ?? HORIZONTES[1];

  const analisis = await analizarMes(informe, mes);
  const horizonte = informe.proyeccion === null ? null : proyectarHorizonte(informe.proyeccion, informe.estadoPrestamo, informe.fechaCorte, dias);
  const pdf = await generarAnalisisPdf(informe, analisis, horizonte);
  return new Response(Buffer.from(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${nombreArchivoAnalisis(informe.clienteId, mes, dias)}"`,
      'Cache-Control': 'no-store',
    },
  });
}
