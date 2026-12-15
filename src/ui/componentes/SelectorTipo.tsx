import { Enlace } from './Enlace.tsx';
import {
  consultaTipos, etiquetaTipo, TIPOS_MEDIOS, TIPOS_VENTAS, type ClaveTipo, type PeriodosDetalle, type TipoMedios, type TiposGrafico, type TipoVentas,
} from '../../core/periodo.ts';

type Props = { clave: ClaveTipo; periodos: PeriodosDetalle; tipos: TiposGrafico; etiqueta: string };

/** Control segmentado chico para el tipo de gráfico de una tarjeta. El tipo vive en la URL: son enlaces, igual que los períodos. */
export function SelectorTipo({ clave, periodos, tipos, etiqueta }: Props) {
  const id = `etiqueta-${clave}`;
  const opciones: readonly (TipoVentas | TipoMedios)[] = clave === 'grafico' ? TIPOS_VENTAS : TIPOS_MEDIOS;
  return (
    <div className="selector-chico">
      <span id={id} className="solo-lectores">{etiqueta}</span>
      <div className="segmentos segmentos-chico" role="group" aria-labelledby={id}>
        {opciones.map((o) => (
          <Enlace
            key={o} replace scroll={false} className="segmento-boton" aria-current={o === tipos[clave] ? 'true' : undefined}
            href={clave === 'grafico' ? consultaTipos(periodos, tipos, 'grafico', o as TipoVentas) : consultaTipos(periodos, tipos, 'graficomedios', o as TipoMedios)}
          >
            {etiquetaTipo(o)}
          </Enlace>
        ))}
      </div>
    </div>
  );
}
