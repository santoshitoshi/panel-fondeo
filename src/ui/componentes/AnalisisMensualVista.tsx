import type { AnalisisMensual, TemaPunto } from '../../core/analisisDemo.ts';
import { IconoDestello } from './Cabecera.tsx';

const TEMAS: Record<TemaPunto, string> = {
  ventas: 'Ventas', canal: 'Canal y medio de pago', producto: 'Producto top', pagos: 'Cumplimiento de pagos', alertas: 'Alertas del mes',
};

const TONOS = { positivo: 'ok', neutro: 'neutro', negativo: 'riesgo' } as const;

/** Etiqueta de quién redactó el análisis: siempre visible, para que nadie confunda el demo con IA. */
export function EtiquetaOrigen({ origen }: { origen: AnalisisMensual['origen'] }) {
  return <span className="ia-origen"><IconoDestello />{origen.etiqueta}</span>;
}

/** Titular, de 3 a 5 puntos y la recomendación destacada (D62). */
export function AnalisisMensualVista({ analisis }: { analisis: AnalisisMensual }) {
  return (
    <article className="analisis">
      <EtiquetaOrigen origen={analisis.origen} />
      <h3 className={`analisis-titular severidad-${TONOS[analisis.tono]}`}>{analisis.titular}</h3>
      <ul className="analisis-puntos">
        {analisis.puntos.map((p) => (
          <li key={p.tema}><strong>{TEMAS[p.tema]}</strong><span>{p.texto}</span></li>
        ))}
      </ul>
      <aside className={`recomendacion recomendacion-${analisis.recomendacion.estado}`} aria-label="Recomendación">
        <strong>Recomendación</strong>
        <p>{analisis.recomendacion.texto}</p>
      </aside>
    </article>
  );
}
