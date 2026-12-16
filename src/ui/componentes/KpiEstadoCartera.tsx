import type { TotalesCartera } from '../../core/rubros.ts';
import { etiquetaEstado } from '../../core/formato.ts';
import { Trazos } from './Casilla.tsx';
import { TarjetaKpi } from './TarjetaKpi.tsx';

const ESTADOS = [
  { clave: 'riesgo', etiqueta: 'Riesgo' },
  { clave: 'atencion', etiqueta: 'Atención' },
  { clave: 'ok', etiqueta: etiquetaEstado('ok') },
] as const;

/** Sexta tarjeta de KPI: cuántos comercios hay en cada estado, con la barra segmentada y los conteos. Sin despliegue. */
export function KpiEstadoCartera({ totales }: { totales: TotalesCartera }) {
  return (
    <TarjetaKpi
      tono="indigo" etiqueta="Estado de la cartera" className="kb-estado"
      icono={<Trazos><path d="M12 3v9h9" /><path d="M20.5 15A9 9 0 1 1 9 3.5" /></Trazos>}
      valor={<>
        <span className="barra-estados" role="img" aria-label={`${totales.riesgo} en Riesgo, ${totales.atencion} en Atención, ${totales.ok} Estable`}>
          {ESTADOS.map(({ clave }) => totales[clave] > 0 && <i key={clave} className={`segmento segmento-${clave}`} style={{ flexGrow: totales[clave] }} />)}
        </span>
        <span className="kb-conteos">
          {ESTADOS.map(({ clave, etiqueta }) => <span key={clave} className={`estado-${clave}`}><strong>{totales[clave]}</strong> {etiqueta}</span>)}
        </span>
      </>}
    />
  );
}
