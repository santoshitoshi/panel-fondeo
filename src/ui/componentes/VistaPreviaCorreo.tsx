import type { ReactNode } from 'react';

type Props = { para: string; asunto: string; cuerpo: string; /** Lo que se agrega debajo del texto (adjuntos, notas internas). */ pie?: ReactNode };

/** Un correo de los agentes (D87), con la misma forma que la vista previa del informe al cliente. Solo presenta el texto que le llega. */
export function VistaPreviaCorreo({ para, asunto, cuerpo, pie }: Props) {
  return (
    <article className="correo" aria-label={`Vista previa del correo: ${asunto}`}>
      <dl className="correo-cabeza">
        <div><dt>De</dt><dd>Fondeo · agentes</dd></div>
        <div><dt>Para</dt><dd>{para}</dd></div>
        <div><dt>Asunto</dt><dd className="correo-asunto">{asunto}</dd></div>
      </dl>
      <div className="correo-cuerpo">
        <p className="correo-texto">{cuerpo}</p>
        {pie}
      </div>
    </article>
  );
}
