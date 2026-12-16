import { SelectorFecha } from './SelectorFecha.tsx';
import type { FechasDeDatos } from '../../core/fechaDatos.ts';
import type { ReactNode } from 'react';
import type { Sector } from '../../domain/types.ts';
import { formatearCentavos } from '../../core/formato.ts';
import { etiquetaSector, type KpisSector as Kpis } from '../../core/sectores.ts';
import { textoCandidatos, textoEstados, textoMotivo, textoPromedio, type DetalleSector } from '../../core/pantallaSector.ts';
import { ChipTexto, migaInicio, migaSector, Migas } from './Cabecera.tsx';
import { Trazos } from './Casilla.tsx';
import { TarjetaKpi, type Tono } from './TarjetaKpi.tsx';
import { Tendencia, VariacionMes } from './Tendencia.tsx';

const ICONOS = {
  comercios: <Trazos><path d="M4 9l1.5-5h13L20 9" /><path d="M5 9v11h14V9" /><path d="M9 20v-6h6v6" /></Trazos>,
  prestado: <Trazos><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /></Trazos>,
  saldo: <Trazos><path d="M12 3v18M16 7.5c-.8-1-2.2-1.5-4-1.5-2.2 0-3.8 1-3.8 2.7 0 4 8 1.8 8 5.6 0 1.7-1.7 2.7-4.2 2.7-1.8 0-3.3-.6-4.2-1.8" /></Trazos>,
  riesgo: <Trazos><circle cx="12" cy="12" r="9" /><path d="M9 9l6 6M15 9l-6 6" /></Trazos>,
  cobrado: <Trazos><path d="M4 17l5-5 4 4 7-8" /><path d="M15 8h5v5" /></Trazos>,
  atrasadas: <Trazos><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Trazos>,
  candidatos: <Trazos><path d="M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 4.5 5.5a2 2 0 0 1 2-2z" /></Trazos>,
} as const;

/** Con `tendencia` (y `variacion`) la tarjeta suma una mini línea de las últimas semanas y la variación contra el mes anterior; con `sub`, una línea secundaria al pie. */
export function Kpi({ icono, tono, etiqueta, valor, tendencia, variacion, sub }: { icono: keyof typeof ICONOS; tono: Tono; etiqueta: string; valor: ReactNode; tendencia?: readonly number[]; variacion?: number | null; sub?: ReactNode }) {
  return (
    <TarjetaKpi
      tono={tono} icono={ICONOS[icono]} etiqueta={etiqueta} valor={valor}
      tendencia={tendencia && <Tendencia valores={tendencia} />}
      pie={variacion !== undefined ? <VariacionMes variacion={variacion} /> : sub}
    />
  );
}

/** Encabezado de la pantalla de sector: ícono de color, nombre y la franja de KPI del sector entero. */
export function EncabezadoSector({ sector, kpis, detalle, saldos, proyeccion, fechas }: {
  sector: Sector; kpis: Kpis; detalle: DetalleSector; saldos: readonly number[]; proyeccion: { semanal: number | null; nota: string | null }; fechas: FechasDeDatos;
}) {
  return (
    <header className={`cabecera-sector sector-${sector}`}>
      <div className={`banda fx-foto fx-banda sector-${sector}`}>
        <Migas items={[migaInicio, migaSector(sector)]} />
        <div className="banda-titulo">
          <h1>{etiquetaSector(sector)}</h1>
          <div className="chips-cabecera">
            <ChipTexto>{kpis.comercios} {kpis.comercios === 1 ? 'comercio' : 'comercios'}</ChipTexto>
            <SelectorFecha fecha={fechas.fecha} desde={fechas.desde} hasta={fechas.hasta} />
          </div>
        </div>
      </div>
      <dl className="kpis-sector sx-kpis">
        <Kpi icono="comercios" tono="indigo" etiqueta="Comercios" valor={kpis.comercios} sub={textoEstados(detalle.riesgo, detalle.atencion)} />
        <Kpi icono="prestado" tono="cian" etiqueta="Monto prestado" valor={formatearCentavos(kpis.montoPrestado)} sub={textoPromedio(detalle.promedioPrestado, kpis.comercios)} />
        <Kpi icono="saldo" tono="fucsia" etiqueta="Saldo por cobrar" valor={formatearCentavos(kpis.saldoPorCobrar)} tendencia={saldos} sub={`Últimas ${saldos.length} semanas`} />
        <Kpi icono="riesgo" tono="rojo" etiqueta="En Riesgo" valor={kpis.enRiesgo} sub={textoMotivo(detalle.motivoPrincipal)} />
        <Kpi icono="candidatos" tono="verde" etiqueta="Candidatos a renovar" valor={kpis.candidatos} sub={textoCandidatos(detalle.candidatos)} />
        <Kpi
          icono="cobrado" tono="violeta" etiqueta="Venta semanal estimada"
          valor={proyeccion.semanal === null ? 'Sin datos' : formatearCentavos(proyeccion.semanal)} sub={proyeccion.nota ?? 'Estimación, no una garantía'}
        />
      </dl>
    </header>
  );
}
