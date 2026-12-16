import type { AnalisisMensual, TemaPunto } from '../../core/analisisDemo.ts';
import { matizDelPunto } from '../../core/matizPunto.ts';
import { PuntoClave, RecomendacionTarjeta, TitularTarjeta } from './PiezasAnalisis.tsx';

export const TEMAS: Record<TemaPunto, string> = {
  ventas: 'Ventas', canal: 'Canal y medio de pago', producto: 'Producto top', pagos: 'Cumplimiento de pagos', alertas: 'Alertas del mes',
};

/** Titular destacado, de 3 a 5 puntos con su valor clave y la recomendación según la gravedad (D62, D75). */
export function AnalisisMensualVista({ analisis }: { analisis: AnalisisMensual }) {
  return (
    <article className="analisis">
      {analisis.entrada !== undefined && <p className="resumen-intro">{analisis.entrada}</p>}
      <TitularTarjeta etiquetaOrigen={analisis.origen.etiqueta} tono="neutro">{analisis.titular}</TitularTarjeta>
      <ul className="hallazgos">
        {analisis.puntos.map((p) => <PuntoClave key={p.tema} tema={p.tema} etiqueta={TEMAS[p.tema]} clave={p.clave} matiz={matizDelPunto(p.tema, p.clave.tono)}>{p.texto}</PuntoClave>)}
      </ul>
      <RecomendacionTarjeta estado={analisis.recomendacion.estado}>{analisis.recomendacion.texto}</RecomendacionTarjeta>
      {analisis.cierre !== undefined && <p className="resumen-intro">{analisis.cierre}</p>}
    </article>
  );
}
