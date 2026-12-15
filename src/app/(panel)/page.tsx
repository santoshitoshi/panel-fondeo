import Link from 'next/link';
import { carteraDeLaPeticion } from '../../ui/datos/carteraDeLaPeticion.ts';
import { IconoSector } from '../../ui/componentes/IconoSector.tsx';
import { IconoEstado } from '../../ui/componentes/EstadoEtiqueta.tsx';
import { etiquetaEstado, formatearFechaLarga } from '../../core/formato.ts';
import { totalesCartera } from '../../core/rubros.ts';
import { etiquetaSector, resumirSectores } from '../../core/sectores.ts';

export const dynamic = 'force-dynamic';

const ESTADOS = [
  { clave: 'riesgo', etiqueta: 'Riesgo' },
  { clave: 'atencion', etiqueta: 'Atención' },
  { clave: 'ok', etiqueta: etiquetaEstado('ok') },
] as const;

export default async function Inicio() {
  const { cartera, fechaCorte } = await carteraDeLaPeticion();
  const totales = totalesCartera(cartera);
  const sectores = resumirSectores(cartera);
  return (
    <main className="pagina">
      <h1>Inicio</h1>
      <p className="corte">Corte al {formatearFechaLarga(fechaCorte)}</p>

      <dl className="totales">
        <div className="total">
          <dt>Comercios</dt>
          <dd>{totales.comercios}</dd>
        </div>
        {ESTADOS.map(({ clave, etiqueta }) => (
          <div key={clave} className={`total estado-${clave}`}>
            <dt><IconoEstado estado={clave} tamano={14} /> {etiqueta}</dt>
            <dd>{totales[clave]}</dd>
          </div>
        ))}
      </dl>

      <h2 className="subtitulo">Sectores</h2>
      <ul className="tarjetas-rubro">
        {sectores.map((r) => (
          <li key={r.sector}>
            <Link href={`/sector/${r.sector}`} className="tarjeta-rubro">
              <span className="rubro-cabeza">
                <span className={`rubro-icono sector-${r.sector}`}><IconoSector sector={r.sector} tamano={22} /></span>
                <span>
                  <span className="rubro-nombre">{etiquetaSector(r.sector)}</span>
                  <span className="rubro-sub">{r.comercios} comercios</span>
                </span>
              </span>
              <span className="barra-estados" role="img" aria-label={`${r.riesgo} en Riesgo, ${r.atencion} en Atención, ${r.ok} Estable`}>
                {ESTADOS.map(({ clave }) => r[clave] > 0 && <i key={clave} className={`segmento segmento-${clave}`} style={{ flexGrow: r[clave] }} />)}
              </span>
              <span className="conteos">
                {ESTADOS.map(({ clave, etiqueta }) => (
                  <span key={clave} className={`estado-${clave}`}><strong>{r[clave]}</strong> {etiqueta}</span>
                ))}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
