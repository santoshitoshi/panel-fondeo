import Link from 'next/link';
import { PERIODOS, type Periodo } from '../../core/periodo.ts';

/** Botones tipo segmento. El período vive en la URL (?periodo=30): son enlaces, no estado del cliente. */
export function SelectorPeriodo({ actual }: { actual: Periodo }) {
  return (
    <div className="barra-periodo">
      <span id="etiqueta-periodo">Período</span>
      <div className="segmentos" role="group" aria-labelledby="etiqueta-periodo">
        {PERIODOS.map((p) => (
          <Link key={p} href={`?periodo=${p}`} replace scroll={false} className="segmento-boton" aria-current={p === actual ? 'true' : undefined}>
            {p} días
          </Link>
        ))}
      </div>
    </div>
  );
}
