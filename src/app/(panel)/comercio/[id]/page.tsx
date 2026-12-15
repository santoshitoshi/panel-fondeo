import Link from 'next/link';
import { notFound } from 'next/navigation';
import { carteraDeLaPeticion } from '../../../../ui/datos/carteraDeLaPeticion.ts';
import { ListaPagos } from '../../../../ui/componentes/ListaPagos.tsx';
import { Estimaciones } from '../../../../ui/componentes/Estimaciones.tsx';
import { Renovacion } from '../../../../ui/componentes/Renovacion.tsx';
import { Alertas } from '../../../../ui/componentes/Alertas.tsx';
import { Conciliacion } from '../../../../ui/componentes/Conciliacion.tsx';
import { Ventas } from '../../../../ui/componentes/Ventas.tsx';
import { KpisVentas } from '../../../../ui/componentes/KpisVentas.tsx';
import { MediosYProducto } from '../../../../ui/componentes/MediosYProducto.tsx';
import { SelectorPeriodo } from '../../../../ui/componentes/SelectorPeriodo.tsx';
import { periodosDesdeConsulta, tiposDesdeConsulta, vistaDelPeriodo } from '../../../../core/periodo.ts';
import { Prestamo } from '../../../../ui/componentes/Prestamo.tsx';
import { EstadoEtiqueta } from '../../../../ui/componentes/EstadoEtiqueta.tsx';
import { etiquetaSector, sectorDeRubro } from '../../../../core/sectores.ts';
import { etiquetaRubro, formatearFechaLarga, fraseEstado } from '../../../../core/formato.ts';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ periodo?: string | string[]; medios?: string | string[]; producto?: string | string[]; grafico?: string | string[]; graficomedios?: string | string[] }> };

export default async function Detalle({ params, searchParams }: Props) {
  const { id } = await params;
  const consulta = await searchParams;
  const periodos = periodosDesdeConsulta(consulta);
  const tipos = tiposDesdeConsulta(consulta);
  const { clientes } = await carteraDeLaPeticion();
  const c = clientes.find((x) => x.clienteId === id);
  if (!c) notFound();

  return (
    <main className="pagina">
      <Link href={`/sector/${sectorDeRubro(c.rubro)}?subrubro=${c.rubro}`} className="volver">← {etiquetaSector(sectorDeRubro(c.rubro))}</Link>
      <header className="cabecera-detalle">
        <div>
          <h1>{c.nombre}</h1>
          <p className="corte">{etiquetaSector(sectorDeRubro(c.rubro))} · {etiquetaRubro(c.rubro)} · Corte al {formatearFechaLarga(c.fechaCorte)}</p>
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
      <SelectorPeriodo clave="periodo" periodos={periodos} tipos={tipos} etiqueta="Período del gráfico" />
      <Ventas vista={vistaDelPeriodo(c, periodos.periodo)} periodos={periodos} tipos={tipos} />
      <MediosYProducto medios={vistaDelPeriodo(c, periodos.medios)} producto={vistaDelPeriodo(c, periodos.producto)} periodos={periodos} tipos={tipos} />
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
