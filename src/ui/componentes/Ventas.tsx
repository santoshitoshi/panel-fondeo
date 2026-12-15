import type { PeriodosDetalle, TiposGrafico, VistaPeriodo } from '../../core/periodo.ts';
import { promedioMovil, segmentosDona, totalesPorCanal } from '../../core/grafico.ts';
import { formatearCentavos, formatearPorcentaje } from '../../core/formato.ts';
import { Dona, type SegmentoVista } from './Dona.tsx';
import { GraficoVentas } from './GraficoVentas.tsx';
import { SelectorPeriodo } from './SelectorPeriodo.tsx';
import { SelectorTipo } from './SelectorTipo.tsx';

const VENTANA_PROMEDIO = 7;

const CANALES = [{ clave: 'caja', etiqueta: 'Caja' }, { clave: 'web', etiqueta: 'Web' }] as const;

/** Proporción de caja y web en el período: una dona chica con su leyenda. */
function CanalesDona({ totales }: { totales: { caja: number; web: number } }) {
  const total = totales.caja + totales.web;
  const geometria = segmentosDona([totales.caja, totales.web], 50, 50, 46, 31);
  const segmentos: SegmentoVista[] = geometria.map((g) => {
    const canal = CANALES[g.indice]!;
    return { clave: canal.clave, d: g.d, etiqueta: canal.etiqueta, monto: formatearCentavos(totales[canal.clave]), pct: formatearPorcentaje(g.fraccion), medio: g.medio };
  });
  const etiqueta = total === 0 ? 'Caja contra web: sin ventas' : `Caja contra web: ${CANALES.map((c) => `${c.etiqueta} ${formatearPorcentaje(totales[c.clave] / total)}`).join(', ')}`;
  return (
    <aside className="canal-dona">
      <h3>Caja vs Web</h3>
      <Dona chica segmentos={segmentos} etiqueta={etiqueta} centro={total === 0 ? { valor: '—', texto: 'sin ventas' } : { valor: formatearPorcentaje(totales.caja / total), texto: 'caja' }} />
      <ul className="dona-leyenda">
        {CANALES.map((c) => (
          <li key={c.clave}>
            <i className={`punto dona-punto dona-${c.clave}`} /> {c.etiqueta}
            <strong>{total === 0 ? '—' : formatearPorcentaje(totales[c.clave] / total)}</strong>
          </li>
        ))}
      </ul>
    </aside>
  );
}

export function Ventas({ vista, periodos, tipos }: { vista: VistaPeriodo; periodos: PeriodosDetalle; tipos: TiposGrafico }) {
  const { serie } = vista;
  const totales = totalesPorCanal(serie);
  return (
    <section className="seccion">
      <div className="encabezado-tarjeta">
        <h2>Ventas diarias <small>{vista.periodo} días</small></h2>
        <div className="selectores-tarjeta">
          <SelectorTipo clave="grafico" periodos={periodos} tipos={tipos} etiqueta="Tipo de gráfico de ventas diarias" />
          <SelectorPeriodo clave="periodo" periodos={periodos} tipos={tipos} etiqueta="Período del gráfico de ventas diarias" chico />
        </div>
      </div>
      <div className="ventas-cuerpo">
        <GraficoVentas key={vista.periodo} serie={serie} promedio={promedioMovil(serie, VENTANA_PROMEDIO)} totales={totales} ventana={VENTANA_PROMEDIO} tipo={tipos.grafico} />
        <CanalesDona totales={totales} />
      </div>
    </section>
  );
}
