import { Enlace } from './Enlace.tsx';
import { consultaPeriodos, PERIODOS, type ClavePeriodo, type PeriodosDetalle, type TiposGrafico } from '../../core/periodo.ts';

/**
 * Botones tipo segmento. El período vive en la URL (?periodo=30, ?medios=60, ?producto=30): son enlaces, no estado del cliente.
 * Cada selector toca solo su clave y conserva las otras (D50).
 */
export function SelectorPeriodo({ clave, periodos, tipos, etiqueta, chico }: { clave: ClavePeriodo; periodos: PeriodosDetalle; tipos: TiposGrafico; etiqueta: string; chico?: boolean }) {
  const id = `etiqueta-${clave}`;
  const grupo = (
    <div className={chico ? 'segmentos segmentos-chico' : 'segmentos'} role="group" aria-labelledby={id}>
      {PERIODOS.map((p) => (
        <Enlace key={p} href={consultaPeriodos(periodos, clave, p, tipos)} replace scroll={false} className="segmento-boton" aria-current={p === periodos[clave] ? 'true' : undefined}>
          {chico ? p : `${p} días`}
        </Enlace>
      ))}
    </div>
  );
  return chico
    ? <div className="selector-chico"><span id={id} className="solo-lectores">{etiqueta}</span>{grupo}</div>
    : <div className="barra-periodo"><span id={id}>{etiqueta}</span>{grupo}</div>;
}
