import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cargarCartera } from '../../../ui/datos/cargarCartera.ts';
import { GraficoVentas } from '../../../ui/componentes/GraficoVentas.tsx';
import { ListaPagos } from '../../../ui/componentes/ListaPagos.tsx';
import { Estimaciones } from '../../../ui/componentes/Estimaciones.tsx';
import { Renovacion } from '../../../ui/componentes/Renovacion.tsx';
import { Alertas } from '../../../ui/componentes/Alertas.tsx';
import { Conciliacion } from '../../../ui/componentes/Conciliacion.tsx';
import {
  etiquetaEstado, etiquetaRubro, formatearCentavos, formatearCobertura, formatearFechaLarga, formatearPorcentaje, formatearVariacion, nombreDia,
} from '../../../core/formato.ts';

export const dynamic = 'force-dynamic';

const MEDIOS = [
  { clave: 'efectivo', etiqueta: 'Efectivo' },
  { clave: 'tarjeta', etiqueta: 'Tarjeta' },
  { clave: 'online', etiqueta: 'Online' },
] as const;

export default async function Detalle({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { clientes } = await cargarCartera();
  const c = clientes.find((x) => x.clienteId === id);
  if (!c) notFound();
  const p = c.estadoPrestamo;

  return (
    <main className="pagina">
      <Link href={`/rubro/${c.rubro}`} className="volver">← {etiquetaRubro(c.rubro)}</Link>
      <h1>{c.nombre} <span className={`estado estado-${c.estado}`}>{etiquetaEstado(c.estado)}</span></h1>
      <p className="corte">{etiquetaRubro(c.rubro)} · Corte al {formatearFechaLarga(c.fechaCorte)}</p>

      <Alertas alertas={c.alertas} />
      <Renovacion renovacion={c.renovacion} />

      <section className="seccion">
        <h2>Ventas</h2>
        <dl className="metricas">
          <div><dt>Últimos 7 días</dt><dd>{formatearCentavos(c.ventas.d7)}</dd></div>
          <div><dt>Últimos 30 días</dt><dd>{formatearCentavos(c.ventas.d30)} <small>{formatearVariacion(c.variacion30d)} vs 30 previos</small></dd></div>
          <div><dt>Últimos 90 días</dt><dd>{formatearCentavos(c.ventas.d90)}</dd></div>
          <div><dt>Ticket promedio</dt><dd>{c.ticketPromedio === null ? '—' : formatearCentavos(c.ticketPromedio)}</dd></div>
          <div><dt>Cobertura de cuota</dt><dd>{formatearCobertura(c.cobertura)}</dd></div>
          <div>
            <dt>Mejor / peor día</dt>
            <dd>{c.mejorPeorDia ? `${nombreDia(c.mejorPeorDia.mejor.dia)} / ${nombreDia(c.mejorPeorDia.peor.dia)}` : '—'}</dd>
          </div>
        </dl>
        <GraficoVentas serie={c.serie} />
      </section>

      <div className="dos-columnas">
        <section className="seccion">
          <h2>Medios de pago <small>90 días</small></h2>
          {c.mezclaMedios === null ? <p className="vacio">Sin ventas.</p> : (
            <ul className="mezcla">
              {MEDIOS.map(({ clave, etiqueta }) => (
                <li key={clave}>
                  <span>{etiqueta}</span>
                  <span className="barra-mezcla" aria-hidden="true"><i style={{ width: `${c.mezclaMedios![clave] * 100}%` }} /></span>
                  <span>{formatearPorcentaje(c.mezclaMedios![clave])}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="seccion">
          <h2>Producto más vendido <small>90 días</small></h2>
          {c.productoTop === null ? <p className="vacio">Sin ventas.</p> : (
            <p className="destacado">
              {c.productoTop.producto}
              <small>{formatearPorcentaje(c.productoTop.participacion)} de las ventas · {formatearCentavos(c.productoTop.monto)}</small>
            </p>
          )}
        </section>
      </div>

      <section className="seccion">
        <h2>Préstamo</h2>
        <dl className="metricas">
          <div><dt>Otorgado</dt><dd>{formatearCentavos(p.montoOtorgado)} <small>el {formatearFechaLarga(p.fechaOtorgado)}</small></dd></div>
          <div><dt>Total a pagar</dt><dd>{formatearCentavos(p.totalAPagar)}</dd></div>
          <div><dt>Cuota semanal</dt><dd>{formatearCentavos(p.cuotaSemanal)}</dd></div>
          <div><dt>Pagado</dt><dd>{formatearCentavos(p.pagado)}</dd></div>
          <div><dt>Saldo</dt><dd className="saldo">{formatearCentavos(p.saldo)}</dd></div>
          <div><dt>{p.saldado ? 'Saldado el' : 'Fecha de saldo'}</dt><dd>{p.fechaSaldo ? formatearFechaLarga(p.fechaSaldo) : '—'}</dd></div>
          <div><dt>Cuotas pagadas</dt><dd>{p.cuotasPagadas} de {p.cuotasTotales}</dd></div>
          <div><dt>Cuotas atrasadas</dt><dd className={p.cuotasAtrasadas > 0 ? 'estado-riesgo' : undefined}>{p.cuotasAtrasadas}</dd></div>
          <div><dt>Próximo pago</dt><dd>{p.proximoPago ? formatearFechaLarga(p.proximoPago) : 'Sin cuotas pendientes'}</dd></div>
        </dl>
      </section>

      <section className="seccion">
        <h2>Pagos <small>{c.pagos.length}</small></h2>
        {c.pagos.length === 0 ? <p className="vacio">Todavía no hay pagos.</p> : <ListaPagos pagos={c.pagos} />}
      </section>

      <Estimaciones proyeccion={c.proyeccion} />
      <Conciliacion conciliacion={c.conciliacion} />
    </main>
  );
}
