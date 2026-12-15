import { resumirCartera } from '../../../../../ui/datos/cargarCartera.ts';
import { carteraDeLaPeticion } from '../../../../../ui/datos/carteraDeLaPeticion.ts';
import { generarResumenCarteraPdf, nombreArchivoResumenCartera } from '../../../../../ui/pdf/resumenCarteraPdf.ts';

export const dynamic = 'force-dynamic';

/** Descarga del resumen de la cartera (el del panel de Inicio) como PDF (D68). El proxy ya exige sesión. */
export async function GET(): Promise<Response> {
  const cartera = await carteraDeLaPeticion();
  const resumen = await resumirCartera(cartera);
  const pdf = await generarResumenCarteraPdf(resumen, { ultimoDia: cartera.fechasHabilitadas.hasta });
  return new Response(Buffer.from(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${nombreArchivoResumenCartera(resumen.corte)}"`,
      'Cache-Control': 'no-store',
    },
  });
}
