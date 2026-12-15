import { carteraDeLaPeticion } from '../../../../ui/datos/carteraDeLaPeticion.ts';
import { generarInformePdf, nombreArchivoInforme } from '../../../../ui/pdf/informePdf.ts';

export const dynamic = 'force-dynamic';

/** Descarga directa del informe del comercio, como archivo PDF (D41). */
export async function GET(_pedido: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await params;
  const { clientes } = await carteraDeLaPeticion();
  const informe = clientes.find((c) => c.clienteId === id);
  if (!informe) return new Response('Comercio no encontrado', { status: 404 });
  const pdf = await generarInformePdf(informe);
  return new Response(Buffer.from(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${nombreArchivoInforme(informe.clienteId, informe.fechaCorte)}"`,
      'Cache-Control': 'no-store',
    },
  });
}
