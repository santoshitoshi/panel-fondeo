import { carteraDeLaPeticion } from '../../../../../ui/datos/carteraDeLaPeticion.ts';
import { informeParaClienteDe, mesParaEnviar } from '../../../../../core/informeParaCliente.ts';
import { generarInformeClientePdf, nombreArchivoInformeCliente } from '../../../../../ui/pdf/informeClientePdf.ts';

export const dynamic = 'force-dynamic';

/** Descarga del resumen que recibe el cliente (lista blanca de campos, D63). Sin `mes` se usa el que se enviaría. */
export async function GET(pedido: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await params;
  const { clientes } = await carteraDeLaPeticion();
  const informe = clientes.find((c) => c.clienteId === id);
  if (!informe) return new Response('Comercio no encontrado', { status: 404 });

  const mes = new URL(pedido.url).searchParams.get('mes') ?? mesParaEnviar(informe.meses);
  if (mes === null || !informe.meses.some((m) => m.mes === mes)) return new Response('Mes sin datos', { status: 400 });

  const pdf = await generarInformeClientePdf(informeParaClienteDe(informe, mes));
  return new Response(Buffer.from(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${nombreArchivoInformeCliente(informe.clienteId, mes)}"`,
      'Cache-Control': 'no-store',
    },
  });
}
