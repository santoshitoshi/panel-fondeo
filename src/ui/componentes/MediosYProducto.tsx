import type { ReactNode } from 'react';
import { formatearCentavos, formatearPorcentaje } from '../../core/formato.ts';
import type { PeriodosDetalle, TiposGrafico, VistaPeriodo } from '../../core/periodo.ts';
import { segmentosDona } from '../../core/grafico.ts';
import { Dona, type SegmentoVista } from './Dona.tsx';
import { SelectorPeriodo } from './SelectorPeriodo.tsx';
import { SelectorTipo } from './SelectorTipo.tsx';

const Trazos = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
);

const MEDIOS = [
  { clave: 'efectivo', etiqueta: 'Efectivo', icono: <Trazos><rect x="3" y="7" width="18" height="10" rx="2" /><circle cx="12" cy="12" r="2.2" /></Trazos> },
  { clave: 'tarjeta', etiqueta: 'Tarjeta', icono: <Trazos><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18" /></Trazos> },
  { clave: 'online', etiqueta: 'Online', icono: <Trazos><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 3.5 5.7 3.5 9s-1 6.3-3.5 9c-2.5-2.7-3.5-5.7-3.5-9S9.5 5.7 12 3z" /></Trazos> },
  { clave: 'cripto', etiqueta: 'Cripto', icono: <Trazos><circle cx="12" cy="12" r="9" /><path d="M14.6 9.6c-.4-.9-1.4-1.4-2.6-1.4-1.4 0-2.5.7-2.5 1.9 0 2.7 5 1.2 5 3.9 0 1.2-1.1 1.9-2.5 1.9-1.2 0-2.2-.5-2.6-1.4M12 6.5v1.7M12 15.8v1.7" /></Trazos> },
] as const;

/** Cripto solo aparece en los comercios que cobran con él (D84); los otros tres medios se muestran siempre. */
const medioVisible = (clave: (typeof MEDIOS)[number]['clave'], montos: Record<string, number>) => clave !== 'cripto' || montos.cripto! > 0;

type Montos = NonNullable<VistaPeriodo['montosMedios']>;

/** Dona de medios de pago con el total en el centro y la leyenda con montos y porcentajes. */
function MediosDona({ montos, mezcla }: { montos: Montos; mezcla: NonNullable<VistaPeriodo['mezclaMedios']> }) {
  const lista = MEDIOS.filter((m) => medioVisible(m.clave, montos));
  const total = lista.reduce((suma, m) => suma + montos[m.clave], 0);
  const segmentos: SegmentoVista[] = segmentosDona(lista.map((m) => montos[m.clave]), 50, 50, 46, 31).map((g) => {
    const m = lista[g.indice]!;
    return { clave: m.clave, d: g.d, etiqueta: m.etiqueta, monto: formatearCentavos(montos[m.clave]), pct: formatearPorcentaje(mezcla[m.clave]), medio: g.medio };
  });
  const etiqueta = `Medios de pago: ${lista.map((m) => `${m.etiqueta} ${formatearPorcentaje(mezcla[m.clave])}, ${formatearCentavos(montos[m.clave])}`).join('; ')}`;
  return (
    <div className="medios-dona">
      <Dona segmentos={segmentos} etiqueta={etiqueta} centro={{ valor: formatearCentavos(total), texto: 'total' }} />
      <ul className="dona-leyenda dona-leyenda-grande">
        {lista.map((m) => (
          <li key={m.clave}>
            <span className="medio-nombre"><i className={`punto dona-punto dona-${m.clave}`} /> {m.etiqueta}</span>
            <span className="leyenda-monto">{m.icono} {formatearCentavos(montos[m.clave])}</span>
            <span className={`chip-pct chip-${m.clave}`}>{formatearPorcentaje(mezcla[m.clave])}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

type Props = { periodos: PeriodosDetalle; tipos: TiposGrafico };

export function MediosDePago({ medios, periodos, tipos }: Props & { medios: VistaPeriodo }) {
  const { mezclaMedios: mezcla, montosMedios: montos } = medios;
  const lista = montos === null ? MEDIOS : MEDIOS.filter((m) => medioVisible(m.clave, montos));
  return (
    <section className="seccion">
        <div className="encabezado-tarjeta">
          <h2>Medios de pago <small>{medios.periodo} días</small></h2>
          <div className="selectores-tarjeta">
            <SelectorTipo clave="graficomedios" periodos={periodos} tipos={tipos} etiqueta="Tipo de gráfico de medios de pago" />
            <SelectorPeriodo clave="medios" periodos={periodos} tipos={tipos} etiqueta="Período de medios de pago" chico />
          </div>
        </div>
        {mezcla === null || montos === null ? <p className="vacio">Sin ventas.</p> : tipos.graficomedios === 'dona' ? <MediosDona montos={montos} mezcla={mezcla} /> : (
          <>
            <div
              className="barra-medios" role="img"
              aria-label={lista.map((m) => `${m.etiqueta} ${formatearPorcentaje(mezcla[m.clave])}`).join(', ')}
            >
              {lista.map((m) => montos[m.clave] > 0 && <i key={m.clave} className={`medio-${m.clave}`} style={{ flexGrow: montos[m.clave] }} />)}
            </div>
            <div className="medios-contenedor">
            <ul className={lista.length === 4 ? 'medios-tarjetas medios-cuatro' : 'medios-tarjetas'}>
              {lista.map((m) => (
                <li key={m.clave} className="medio-item">
                  <span className="medio-nombre"><i className={`punto medio-${m.clave}`} /> {m.etiqueta} <span className={`chip-pct chip-${m.clave}`}>{formatearPorcentaje(mezcla[m.clave])}</span></span>
                  <span className="medio-monto">{m.icono} {formatearCentavos(montos[m.clave])}</span>
                </li>
              ))}
            </ul>
            </div>
          </>
        )}
    </section>
  );
}

export function ProductoTop({ producto, periodos, tipos }: Props & { producto: VistaPeriodo }) {
  const top = producto.productoTop;
  return (
    <section className="seccion">
        <div className="encabezado-tarjeta">
          <h2>Producto más vendido <small>{producto.periodo} días</small></h2>
          <SelectorPeriodo clave="producto" periodos={periodos} tipos={tipos} etiqueta="Período del producto más vendido" chico />
        </div>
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
  );
}
