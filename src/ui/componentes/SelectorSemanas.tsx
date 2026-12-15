import { Enlace } from './Enlace.tsx';
import { SEMANAS_COBRANZA } from '../../core/cobranza.ts';

/** 4 / 8 / 12 / 16 semanas del gráfico "Cobranza semanal". Vive en la URL (?semanas=): son enlaces, no estado del cliente. */
export function SelectorSemanas({ semanas }: { semanas: number }) {
  return (
    <div className="selector-chico">
      <span id="etiqueta-semanas" className="solo-lectores">Semanas que muestra el gráfico</span>
      <div className="segmentos segmentos-chico" role="group" aria-labelledby="etiqueta-semanas">
        {SEMANAS_COBRANZA.map((n) => (
          <Enlace key={n} href={`/?semanas=${n}`} replace scroll={false} className="segmento-boton" aria-current={n === semanas ? 'true' : undefined}>{n} sem.</Enlace>
        ))}
      </div>
    </div>
  );
}
