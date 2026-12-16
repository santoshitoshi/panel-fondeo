import type { ReactNode } from 'react';
import type { InformeCliente } from '../../core/informe.ts';
import { estadoCobertura } from '../../core/alertas.ts';
import { etiquetaEstado, formatearCentavos, formatearCobertura, formatearVariacion, nombreDia } from '../../core/formato.ts';
import { IconoEstado } from './EstadoEtiqueta.tsx';
import { TarjetaKpi, type Tono } from './TarjetaKpi.tsx';

const Trazos = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
);
const ICONOS = {
  ventas: <Trazos><path d="M5 20V11M12 20V5M19 20v-6" /></Trazos>,
  ticket: <Trazos><path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z" /><path d="M9 8h6M9 12h6" /></Trazos>,
  cobertura: <Trazos><path d="M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6z" /></Trazos>,
  dia: <Trazos><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></Trazos>,
};

// La variación se dice con flecha y signo, no solo con color.
function Variacion({ variacion }: { variacion: number | null }) {
  if (variacion === null) return <>sin base de comparación</>;
  const clase = variacion > 0 ? 'estado-ok' : variacion < 0 ? 'estado-riesgo' : '';
  const flecha = variacion > 0 ? 'M7 14l5-5 5 5' : variacion < 0 ? 'M7 10l5 5 5-5' : 'M6 12h12';
  return (
    <>
      <span className={`delta ${clase}`}>
        <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d={flecha} /></svg>
        {formatearVariacion(variacion)}
      </span>{' '}vs 30 previos
    </>
  );
}

// Préstamo saldado: no hay cobertura que calificar y queda en un tono neutro (pizarra).
const TONO_ESTADO: Record<ReturnType<typeof estadoCobertura>, Tono> = { ok: 'verde', atencion: 'ambar', riesgo: 'rojo' };

/** Las métricas de ventas como tarjetas de KPI (mismos datos que antes estaban en la sección Ventas). */
export function KpisVentas({ c }: { c: InformeCliente }) {
  const estado = estadoCobertura(c.cobertura);
  const dias = c.mejorPeorDia;
  return (
    <dl className="kpis">
      <TarjetaKpi icono={ICONOS.ventas} tono="indigo" etiqueta="Ventas 30 días" valor={formatearCentavos(c.ventas.d30)} pie={<Variacion variacion={c.variacion30d} />} />
      <TarjetaKpi icono={ICONOS.ventas} tono="cian" etiqueta="Ventas 7 días" valor={formatearCentavos(c.ventas.d7)} />
      <TarjetaKpi icono={ICONOS.ventas} tono="violeta" etiqueta="Ventas 90 días" valor={formatearCentavos(c.ventas.d90)} />
      <TarjetaKpi icono={ICONOS.ticket} tono="azul" etiqueta="Ticket promedio" valor={c.ticketPromedio === null ? '—' : formatearCentavos(c.ticketPromedio)} pie="90 días" />
      <TarjetaKpi
        icono={ICONOS.cobertura} tono={c.estadoPrestamo.saldado ? 'pizarra' : TONO_ESTADO[estado]} etiqueta="Cobertura de cuota" valor={formatearCobertura(c.cobertura)}
        pie={c.estadoPrestamo.saldado ? 'Préstamo saldado' : <span className={`estado-${estado}`}><IconoEstado estado={estado} tamano={13} /> {etiquetaEstado(estado)}</span>}
      />
      <TarjetaKpi icono={ICONOS.dia} tono="violeta" etiqueta="Mejor día" valor={dias ? nombreDia(dias.mejor.dia) : '—'} pie={dias ? `Peor: ${nombreDia(dias.peor.dia)}` : undefined} />
    </dl>
  );
}
