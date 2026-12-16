import type { ReactNode } from 'react';

/** Tonos de las bandas y casillas (D100). Los colores viven en globals.css, en `.kb-<tono>`. */
export type Tono = 'indigo' | 'cian' | 'violeta' | 'azul' | 'fucsia' | 'rojo' | 'verde' | 'ambar' | 'turquesa' | 'pizarra';

/** La tarjeta de KPI de todo el panel: banda de color con ícono y título; valor, mini tendencia y línea al pie sobre blanco. Va dentro de un `<dl>`. */
export function TarjetaKpi({ tono, icono, etiqueta, valor, tendencia, pie, className }: {
  tono: Tono; icono: ReactNode; etiqueta: string; valor: ReactNode; tendencia?: ReactNode; pie?: ReactNode; className?: string | undefined;
}) {
  return (
    <div className={['kb-kpi', `kb-${tono}`, className].filter(Boolean).join(' ')}>
      <dt className="kb-banda"><span className="kb-icono">{icono}</span>{etiqueta}</dt>
      <dd className="kb-valor">{valor}</dd>
      {tendencia !== undefined && <dd className="kb-linea">{tendencia}</dd>}
      {pie !== undefined && <dd className="kb-pie">{pie}</dd>}
    </div>
  );
}
