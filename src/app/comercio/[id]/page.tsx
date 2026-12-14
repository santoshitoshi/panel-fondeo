import Link from 'next/link';
import { notFound } from 'next/navigation';
import { carteraDeLaPeticion } from '../../../ui/datos/carteraDeLaPeticion.ts';
import { ListaPagos } from '../../../ui/componentes/ListaPagos.tsx';
import { Estimaciones } from '../../../ui/componentes/Estimaciones.tsx';
import { Renovacion } from '../../../ui/componentes/Renovacion.tsx';
import { Alertas } from '../../../ui/componentes/Alertas.tsx';
import { Conciliacion } from '../../../ui/componentes/Conciliacion.tsx';
import { Ventas } from '../../../ui/componentes/Ventas.tsx';
import { KpisVentas } from '../../../ui/componentes/KpisVentas.tsx';
import { MediosYProducto } from '../../../ui/componentes/MediosYProducto.tsx';
import { Prestamo } from '../../../ui/componentes/Prestamo.tsx';
import { EstadoEtiqueta } from '../../../ui/componentes/EstadoEtiqueta.tsx';
import { etiquetaRubro, formatearFechaLarga, fraseEstado } from '../../../core/formato.ts';

export const dynamic = 'force-dynamic';

export default async function Detalle({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { clientes } = await carteraDeLaPeticion();
  const c = clientes.find((x) => x.clienteId === id);
  if (!c) notFound();

  return (
    <main className="pagina">
      <Link href={`/rubro/${c.rubro}`} className="volver">← {etiquetaRubro(c.rubro)}</Link>
      <header className="cabecera-detalle">
        <div>
          <h1>{c.nombre}</h1>
          <p className="corte">{etiquetaRubro(c.rubro)} · Corte al {formatearFechaLarga(c.fechaCorte)}</p>
        </div>
        <div className="cabecera-acciones">
          <EstadoEtiqueta estado={c.estado} frase={fraseEstado(c.alertas)} />
          <a href={`/informe/${c.clienteId}/pdf`} download className="boton boton-primario">Descargar PDF</a>
        </div>
      </header>

      <KpisVentas c={c} />

      <div className="dos-columnas dos-columnas-ancha">
        <Alertas alertas={c.alertas} />
        <Renovacion renovacion={c.renovacion} />
      </div>
      <Ventas c={c} />
      <MediosYProducto c={c} />
      <Prestamo c={c} />

      <section className="seccion">
        <h2>Pagos <small>{c.pagos.length}</small></h2>
        {c.pagos.length === 0 ? <p className="vacio">Todavía no hay pagos.</p> : <ListaPagos pagos={c.pagos} />}
      </section>

      <Estimaciones proyeccion={c.proyeccion} />
      <Conciliacion conciliacion={c.conciliacion} />
    </main>
  );
}
