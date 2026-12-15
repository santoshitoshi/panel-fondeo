import type { ReactNode } from 'react';
import type { Matiz } from '../../core/matizPunto.ts';
import type { TemaPunto, ValorClave } from '../../core/analisisDemo.ts';
import type { Estado } from '../../core/alertas.ts';
import type { TemaResumen } from '../../core/resumenCartera.ts';
import { IconoDestello } from './Cabecera.tsx';
import { Trazos } from './Casilla.tsx';

/** Piezas visuales compartidas por "Informe IA" del comercio y "Resumen de la cartera" (D75). Solo presentación. */

export type TemaIcono = TemaPunto | TemaResumen;

const ICONOS: Record<TemaIcono, ReactNode> = {
  ventas: <Trazos><path d="M5 20V11M12 20V5M19 20v-6" /></Trazos>,
  canal: <Trazos><rect x="3" y="6" width="18" height="12" rx="2.5" /><path d="M3 10h18M7 15h3" /></Trazos>,
  producto: <Trazos><path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-3-5.4 3 1.1-6L3.2 9.4l6.1-.8z" /></Trazos>,
  pagos: <Trazos><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 15l2 2 4-4" /></Trazos>,
  alertas: <Trazos><path d="M6 17V11a6 6 0 1112 0v6l1.5 2h-15zM10 21h4" /></Trazos>,
  cobranza: <Trazos><circle cx="12" cy="12" r="9" /><path d="M14.5 9.2c-.5-.8-1.4-1.2-2.5-1.2-1.4 0-2.5.7-2.5 1.8s1 1.6 2.5 2 2.5.9 2.5 2-1.1 1.9-2.5 1.9c-1.2 0-2.1-.5-2.6-1.3M12 6.5V8m0 8v1.5" /></Trazos>,
  saldo: <Trazos><rect x="3" y="7" width="18" height="12" rx="2.5" /><path d="M3 11h18M16 15h2M7 7V5.5A1.5 1.5 0 018.5 4h7A1.5 1.5 0 0117 5.5V7" /></Trazos>,
  sectores: <Trazos><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></Trazos>,
};

export const ICONO_RIESGOS = <Trazos><path d="M12 3.5l9 16H3z" /><path d="M12 10v4.5M12 17.3h.01" /></Trazos>;
export const ICONO_ACCIONES = <Trazos><circle cx="12" cy="12" r="9" /><path d="M8 12.5l2.7 2.7L16 9.8" /></Trazos>;
export const ICONO_RECOMENDACION: Record<Estado, ReactNode> = {
  ok: ICONO_ACCIONES,
  atencion: <Trazos><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5M12 16h.01" /></Trazos>,
  riesgo: ICONO_RIESGOS,
};
export const ICONO_PROYECCION = {
  ventas: ICONOS.ventas,
  cobertura: <Trazos><path d="M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6z" /></Trazos>,
  fecha: <Trazos><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></Trazos>,
  mes: <Trazos><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></Trazos>,
};

/** Titular destacado: ícono, chip de quién redactó y la frase. `tono` pinta la frase (D69). */
export function TitularTarjeta({ etiquetaOrigen, tono, children }: { etiquetaOrigen: string; tono: 'neutro' | 'atencion' | 'riesgo'; children: ReactNode }) {
  return (
    <header className="titular-tarjeta">
      <span className="titular-icono"><IconoDestello /></span>
      <div>
        <span className="ia-origen"><IconoDestello />{etiquetaOrigen}</span>
        <h3 className={`analisis-titular severidad-${tono}`}>{children}</h3>
      </div>
    </header>
  );
}

/** Casilla de un punto: ícono, tema, valor clave grande con color semántico y la frase explicativa debajo. */
export function PuntoClave({ tema, etiqueta, clave, matiz, children }: { tema: TemaIcono; etiqueta: string; clave: ValorClave; matiz?: Matiz; children: ReactNode }) {
  return (
    <li className="hallazgo" data-tono={clave.tono} data-matiz={matiz}>
      <span className="casilla-icono">{ICONOS[tema]}</span>
      <div className="hallazgo-cabeza">
        <span className="hallazgo-etiqueta">{etiqueta}</span>
        <strong className="hallazgo-valor">{clave.valor}</strong>
      </div>
      <p className="hallazgo-texto">{children}</p>
    </li>
  );
}

/** Tarjeta blanca con título e ícono: así ninguna sección del panel queda flotando sobre el fondo gris. */
export function TarjetaPanel({ titulo, icono, children }: { titulo?: string; icono?: ReactNode; children: ReactNode }) {
  return (
    <section className="tarjeta-panel">
      {titulo !== undefined && <h4 className="panel-tarjeta-titulo">{icono !== undefined && <span className="envio-titulo-icono">{icono}</span>}{titulo}</h4>}
      {children}
    </section>
  );
}

const TITULO_RECOMENDACION: Record<Estado, string> = { ok: 'Nada urgente', atencion: 'Conviene revisar', riesgo: 'Urgente' };

/** Recomendación con ícono y color según la gravedad: verde nada urgente, ámbar revisar, rojo urgente. */
export function RecomendacionTarjeta({ estado, children }: { estado: Estado; children: ReactNode }) {
  return (
    <aside className="recomendacion-tarjeta" data-estado={estado} aria-label="Recomendación">
      <span className="recomendacion-icono">{ICONO_RECOMENDACION[estado]}</span>
      <div>
        <strong>Recomendación · {TITULO_RECOMENDACION[estado]}</strong>
        <p>{children}</p>
      </div>
    </aside>
  );
}

/** Mini tarjeta de una cifra con ícono (pestañas de proyecciones). */
export function CifraTarjeta({ icono, etiqueta, children, pie }: { icono: ReactNode; etiqueta: string; children: ReactNode; pie?: ReactNode }) {
  return (
    <div className="cifra-tarjeta">
      <span className="casilla-icono">{icono}</span>
      <dt>{etiqueta}</dt>
      <dd>{children}</dd>
      {pie !== undefined && <small>{pie}</small>}
    </div>
  );
}
