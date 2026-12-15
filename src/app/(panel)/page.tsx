import Link from 'next/link';
import { carteraDeLaPeticion } from '../../ui/datos/carteraDeLaPeticion.ts';
import { IconoRubro } from '../../ui/componentes/IconoRubro.tsx';
import { IconoEstado } from '../../ui/componentes/EstadoEtiqueta.tsx';
import { etiquetaEstado, etiquetaRubro, formatearFechaLarga } from '../../core/formato.ts';
import { resumirRubros, totalesCartera } from '../../core/rubros.ts';

export const dynamic = 'force-dynamic';

const ESTADOS = [
  { clave: 'riesgo', etiqueta: 'Riesgo' },
  { clave: 'atencion', etiqueta: 'Atención' },
  { clave: 'ok', etiqueta: etiquetaEstado('ok') },
] as const;

export default async function Inicio() {
  const { cartera, fechaCorte } = await carteraDeLaPeticion();
  const totales = totalesCartera(cartera);
  const rubros = resumirRubros(cartera);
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

      <h2 className="subtitulo">Rubros</h2>
      <ul className="tarjetas-rubro">
        {rubros.map((r) => (
          <li key={r.rubro}>
            <Link href={`/rubro/${r.rubro}`} className="tarjeta-rubro">
              <span className="rubro-cabeza">
                <span className={`rubro-icono rubro-${r.rubro}`}><IconoRubro rubro={r.rubro} tamano={22} /></span>
                <span>
                  <span className="rubro-nombre">{etiquetaRubro(r.rubro)}</span>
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
