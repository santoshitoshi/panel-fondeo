import type { Estado } from '../../core/alertas.ts';
import { etiquetaEstado } from '../../core/formato.ts';

// El estado se dice con color, ícono y palabra: el color solo no alcanza para quien no distingue rojos y verdes.
function Icono({ estado }: { estado: Estado }) {
  const trazo = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <svg viewBox="0 0 24 24" width="44" height="44" aria-hidden="true" {...trazo}>
      {estado === 'ok' && <><circle cx="12" cy="12" r="10" /><path d="M7.5 12.5l3 3 6-6.5" /></>}
      {estado === 'atencion' && <><path d="M12 3.5l9.5 16.5h-19z" /><path d="M12 10v4.5M12 17.2v.1" /></>}
      {estado === 'riesgo' && <><circle cx="12" cy="12" r="10" /><path d="M8.5 8.5l7 7M15.5 8.5l-7 7" /></>}
    </svg>
  );
}

/** Estado del comercio, grande y con su motivo; a la derecha va la acción (descargar el informe). */
export function EstadoBanner({ estado, frase, descargaHref }: { estado: Estado; frase: string; descargaHref: string }) {
  return (
    <div className={`banner banner-${estado}`} role="status">
      <Icono estado={estado} />
      <div className="banner-texto">
        <span className="banner-estado">{etiquetaEstado(estado)}</span>
        <span className="banner-frase">{frase}</span>
      </div>
      <a href={descargaHref} download className="boton boton-primario banner-boton">Descargar PDF</a>
    </div>
  );
}
