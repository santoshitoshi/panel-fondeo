import type { ReactNode } from 'react';
import { formatearCentavos, formatearPorcentaje } from '../../core/formato.ts';
import type { VistaPeriodo } from '../../core/periodo.ts';

const Trazos = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
);

const MEDIOS = [
  { clave: 'efectivo', etiqueta: 'Efectivo', icono: <Trazos><rect x="3" y="7" width="18" height="10" rx="2" /><circle cx="12" cy="12" r="2.2" /></Trazos> },
  { clave: 'tarjeta', etiqueta: 'Tarjeta', icono: <Trazos><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18" /></Trazos> },
  { clave: 'online', etiqueta: 'Online', icono: <Trazos><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 3.5 5.7 3.5 9s-1 6.3-3.5 9c-2.5-2.7-3.5-5.7-3.5-9S9.5 5.7 12 3z" /></Trazos> },
] as const;

export function MediosYProducto({ vista }: { vista: VistaPeriodo }) {
  const { mezclaMedios: mezcla, montosMedios: montos, productoTop: top, periodo } = vista;
  return (
    <div className="dos-columnas dos-columnas-ancha">
      <section className="seccion">
        <h2>Medios de pago <small>{periodo} días</small></h2>
        {mezcla === null || montos === null ? <p className="vacio">Sin ventas.</p> : (
          <>
            <div
              className="barra-medios" role="img"
              aria-label={MEDIOS.map((m) => `${m.etiqueta} ${formatearPorcentaje(mezcla[m.clave])}`).join(', ')}
            >
              {MEDIOS.map((m) => montos[m.clave] > 0 && <i key={m.clave} className={`medio-${m.clave}`} style={{ flexGrow: montos[m.clave] }} />)}
            </div>
            <ul className="medios-tarjetas">
              {MEDIOS.map((m) => (
                <li key={m.clave} className="medio-item">
                  <span className="medio-nombre"><i className={`punto medio-${m.clave}`} /> {m.etiqueta} <span className={`chip-pct chip-${m.clave}`}>{formatearPorcentaje(mezcla[m.clave])}</span></span>
                  <span className="medio-monto">{m.icono} {formatearCentavos(montos[m.clave])}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      <section className="seccion">
        <h2>Producto más vendido <small>{periodo} días</small></h2>
        {top === null ? <p className="vacio">Sin ventas.</p> : (
          <>
            <p className="destacado">
              {top.producto}
              <small>{formatearCentavos(top.monto)} vendidos</small>
            </p>
            <div className="progreso" role="img" aria-label={`${formatearPorcentaje(top.participacion)} de las ventas`}>
              <div className="progreso-barra"><i style={{ width: `${top.participacion * 100}%` }} /></div>
              <p className="progreso-leyenda"><span><strong>{formatearPorcentaje(top.participacion)}</strong> de las ventas</span></p>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
