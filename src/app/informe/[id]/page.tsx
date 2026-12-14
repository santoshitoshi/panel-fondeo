import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cargarCartera } from '../../../ui/datos/cargarCartera.ts';
import { BotonPdf } from '../../../ui/componentes/BotonPdf.tsx';
import { Alertas } from '../../../ui/componentes/Alertas.tsx';
import { Renovacion } from '../../../ui/componentes/Renovacion.tsx';
import { Ventas } from '../../../ui/componentes/Ventas.tsx';
import { MediosYProducto } from '../../../ui/componentes/MediosYProducto.tsx';
import { Prestamo } from '../../../ui/componentes/Prestamo.tsx';
import { Estimaciones } from '../../../ui/componentes/Estimaciones.tsx';
import { Conciliacion } from '../../../ui/componentes/Conciliacion.tsx';
import { etiquetaEstado, etiquetaRubro, formatearFechaLarga } from '../../../core/formato.ts';

export const dynamic = 'force-dynamic';

/** Informe para el prestamista (PLAN sección 5): una página por comercio, pensada para imprimirse o guardarse como PDF. */
export default async function Informe({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { clientes } = await cargarCartera();
  const c = clientes.find((x) => x.clienteId === id);
  if (!c) notFound();

  return (
    <main className="pagina informe">
      <div className="barra no-imprimir">
        <Link href={`/comercio/${c.clienteId}`} className="volver">← Detalle</Link>
        <BotonPdf />
      </div>

      <header className="informe-cabecera">
        <p className="informe-tipo">Informe para el prestamista</p>
        <h1>{c.nombre}</h1>
        <p className="corte">
          {etiquetaRubro(c.rubro)} · Corte al {formatearFechaLarga(c.fechaCorte)} · Estado: <strong className={`estado-${c.estado}`}>{etiquetaEstado(c.estado)}</strong>
        </p>
      </header>

      <Alertas alertas={c.alertas} />
      <Renovacion renovacion={c.renovacion} />
      <Ventas c={c} />
      <MediosYProducto c={c} />
      <Prestamo c={c} />
      <Estimaciones proyeccion={c.proyeccion} />
      <Conciliacion conciliacion={c.conciliacion} />

      <footer className="nota">
        Informe al corte del {formatearFechaLarga(c.fechaCorte)}. Los montos están en dólares. Las estimaciones no son una garantía. Datos de demostración.
      </footer>
    </main>
  );
}
