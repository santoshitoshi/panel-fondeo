import { Fragment, type ReactNode } from 'react';
import { lineasDe, type OrigenDeLinea } from '../../core/textoAprobado.ts';

type Props = {
  para: string; asunto: string; cuerpo: string;
  /** Con esto se resalta qué líneas salen de los datos y cuáles redactó Claude (D128). */
  origenLineas?: OrigenDeLinea[] | undefined;
  /** Lo que se agrega debajo del texto (adjuntos, notas internas). */
  pie?: ReactNode;
};

/** Un correo de los agentes (D87), con la misma forma que la vista previa del informe al cliente. Solo presenta el texto que le llega. */
export function VistaPreviaCorreo({ para, asunto, cuerpo, origenLineas, pie }: Props) {
  const lineas = lineasDe({ cuerpo, origenLineas });
  return (
    <article className="correo" aria-label={`Vista previa del correo: ${asunto}`}>
      <dl className="correo-cabeza">
        <div><dt>De</dt><dd>Fondeo · agentes</dd></div>
        <div><dt>Para</dt><dd>{para}</dd></div>
        <div><dt>Asunto</dt><dd className="correo-asunto">{asunto}</dd></div>
      </dl>
      <div className="correo-cuerpo">
        {origenLineas !== undefined && (
          <p className="tx-leyenda">
            <mark className="tx-datos">Viene de los datos</mark>
            {lineas.some((l) => l.origen === 'ia') && <span className="tx-ia">Redactado por Claude</span>}
            <span>Sin marca: texto fijo</span>
          </p>
        )}
        <p className="correo-texto">
          {lineas.map((l, i) => (
            <Fragment key={i}>
              {i > 0 && '\n'}
              {l.origen === 'datos' ? <mark className="tx-datos">{l.texto}</mark> : l.origen === 'ia' ? <span className="tx-ia" title="Redactado por Claude">{l.texto}</span> : l.texto}
            </Fragment>
          ))}
        </p>
        {pie}
      </div>
    </article>
  );
}
