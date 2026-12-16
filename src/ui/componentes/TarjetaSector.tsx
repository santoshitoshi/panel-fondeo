import { Enlace } from './Enlace.tsx';
import { IconoSector } from './IconoSector.tsx';
import { IconoEstado } from './EstadoEtiqueta.tsx';
import { etiquetaSector, type ResumenSector } from '../../core/sectores.ts';
import { proporcion } from '../../core/rubros.ts';
import { formatearCentavos } from '../../core/formato.ts';

const ESTADOS = [
  { clave: 'riesgo', etiqueta: 'Riesgo' },
  { clave: 'atencion', etiqueta: 'Atención' },
  { clave: 'ok', etiqueta: 'Estable' },
] as const;

/** Tarjeta de sector: ícono, nombre, barra segmentada y un renglón por estado con su barra proporcional. */
export function TarjetaSector({ resumen: r }: { resumen: ResumenSector }) {
  return (
    <Enlace href={`/sector/${r.sector}`} className={`tarjeta-rubro sector-${r.sector}`} data-tic="tarjeta-sector">
      <span className="rubro-franja" aria-hidden="true" />
      <span className={`rubro-cabeza fx-foto fx-cabeza sector-${r.sector}`}>
        <span className={`rubro-icono sector-${r.sector}`}><IconoSector sector={r.sector} tamano={26} /></span>
        <span>
          <span className="rubro-nombre">{etiquetaSector(r.sector)}</span>
          <span className="rubro-sub">{r.comercios} comercios</span>
        </span>
      </span>
      <dl className="sector-datos">
        <div><dt>Monto prestado</dt><dd>{formatearCentavos(r.montoPrestado)}</dd></div>
        <div><dt>Saldo por cobrar</dt><dd>{formatearCentavos(r.saldoPorCobrar)}</dd></div>
        <div><dt>Candidatos a renovar</dt><dd>{r.candidatos}</dd></div>
      </dl>
      <span className="barra-estados" role="img" aria-label={`${r.riesgo} en Riesgo, ${r.atencion} en Atención, ${r.ok} Estable`}>
        {ESTADOS.map(({ clave }) => r[clave] > 0 && <i key={clave} className={`segmento segmento-${clave}`} style={{ flexGrow: r[clave] }} />)}
      </span>
      <span className="renglones">
        {ESTADOS.map(({ clave, etiqueta }) => (
          <span key={clave} className={`renglon estado-${clave}`}>
            <IconoEstado estado={clave} tamano={16} />
            <span className="renglon-texto"><strong>{r[clave]}</strong> {etiqueta}</span>
            <span className="mini-barra" aria-hidden="true"><i className={`segmento-${clave}`} style={{ width: `${proporcion(r[clave], r.comercios) * 100}%` }} /></span>
          </span>
        ))}
      </span>
    </Enlace>
  );
}
