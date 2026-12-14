import type { InformeCliente } from '../../core/informe.ts';
import { formatearCentavos, formatearCobertura, formatearVariacion, nombreDia } from '../../core/formato.ts';
import { GraficoVentas } from './GraficoVentas.tsx';

export function Ventas({ c }: { c: InformeCliente }) {
  return (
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
  );
}
