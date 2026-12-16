// Los cuatro agentes de la sección "Agentes" (D87): catálogo, configuración y próxima ejecución. Lógica pura.
//
// El informe mensual al cliente (D63) ya guarda su configuración por comercio (`core/envios.ts`): acá no se duplica. Los otros tres
// agentes guardan la suya en `ConfigsAgentes`. No hay programador real: la "próxima ejecución" se calcula desde la fecha de los
// datos (D2, D83) y "Simular ahora" ejecuta el agente con esa misma fecha.

import type { FechaISO } from '../domain/types.ts';
import { sumarDias } from '../domain/fechas.ts';
import { DIA_MAXIMO, DIA_MINIMO } from './envios.ts';

export const AGENTES = ['informe_cliente', 'informe_prestamista', 'cobranza', 'resumen_diario'] as const;
export type AgenteId = (typeof AGENTES)[number];

export const esAgente = (x: unknown): x is AgenteId => typeof x === 'string' && (AGENTES as readonly string[]).includes(x);

/** A quién le llega lo que arma el agente. */
export type DestinoAgente = 'cliente' | 'prestamista' | 'analista';

export type InfoAgente = {
  nombre: string;
  /** Para listas apretadas, como la KPI de ejecutados. */
  corto: string;
  descripcion: string;
  destino: DestinoAgente;
  /** Lo que sale a un cliente o al prestamista pasa por la bandeja de aprobación; el resumen del analista es interno. */
  requiereAprobacion: boolean;
};

export const CATALOGO: Readonly<Record<AgenteId, InfoAgente>> = {
  informe_cliente: {
    nombre: 'Informe mensual al cliente',
    corto: 'Informe mensual',
    descripcion: 'Cada mes le envía a cada comercio el resumen de sus ventas, pagos y saldo.',
    destino: 'cliente',
    requiereAprobacion: true,
  },
  informe_prestamista: {
    nombre: 'Informe al prestamista',
    corto: 'Prestamista',
    descripcion: 'Cada mes arma el resumen de la cartera para el inversor: cobranza, riesgos y proyección.',
    destino: 'prestamista',
    requiereAprobacion: true,
  },
  cobranza: {
    nombre: 'Cobranza preventiva',
    corto: 'Cobranza',
    descripcion: 'Recuerda la cuota antes de que venza y da seguimiento a las atrasadas, con un tono cada vez más directo y siempre respetuoso.',
    destino: 'cliente',
    requiereAprobacion: true,
  },
  resumen_diario: {
    nombre: 'Resumen diario del analista',
    corto: 'Resumen',
    descripcion: 'Cada día le entrega al analista las acciones de hoy de la cartera.',
    destino: 'analista',
    requiereAprobacion: false,
  },
};

export type ConfigPrestamista = { activo: boolean; dia: number };
export type ConfigCobranza = {
  activo: boolean;
  /** Días antes del vencimiento en que se recuerda la cuota. */
  diasAntes: number;
  /** Días de atraso (de la cuota vencida más vieja) desde los que el aviso es amable, firme y desde los que se avisa al analista. */
  diasAmable: number;
  diasFirme: number;
  diasAnalista: number;
};
export type ConfigResumenDiario = { activo: boolean; hora: number };
export type ConfigsAgentes = { prestamista: ConfigPrestamista; cobranza: ConfigCobranza; resumenDiario: ConfigResumenDiario };

/** Escalones de fábrica de la cobranza, en días. El aviso al analista arranca a los 10 días de atraso (D87). */
export const DIAS_ANTES_PREDETERMINADO = 2;
export const DIAS_AMABLE_PREDETERMINADO = 1;
export const DIAS_FIRME_PREDETERMINADO = 8;
export const DIAS_AVISO_ANALISTA_PREDETERMINADO = 10;

export const CONFIGS_PREDETERMINADAS: ConfigsAgentes = {
  prestamista: { activo: false, dia: DIA_MINIMO },
  cobranza: {
    activo: false, diasAntes: DIAS_ANTES_PREDETERMINADO, diasAmable: DIAS_AMABLE_PREDETERMINADO,
    diasFirme: DIAS_FIRME_PREDETERMINADO, diasAnalista: DIAS_AVISO_ANALISTA_PREDETERMINADO,
  },
  resumenDiario: { activo: false, hora: 7 },
};

/** Los escalones de la cobranza en el orden en que ocurren. */
export const ESCALONES = ['diasAntes', 'diasAmable', 'diasFirme', 'diasAnalista'] as const;
export type Escalon = (typeof ESCALONES)[number];

/** Lo que se lee antes y después del número en la línea de tiempo: "2 días antes" (del vencimiento), "día 8" (de atraso). */
export function unidadDeEscalon(escalon: Escalon, dias: number): { antes: string; despues: string } {
  if (escalon !== 'diasAntes') return { antes: 'día', despues: '' };
  return { antes: '', despues: dias === 1 ? 'día antes' : 'días antes' };
}

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const entero = (x: unknown, minimo: number, maximo: number): x is number => typeof x === 'number' && Number.isInteger(x) && x >= minimo && x <= maximo;

function leerCobranza(x: unknown): ConfigCobranza {
  const d = CONFIGS_PREDETERMINADAS.cobranza;
  if (!esObjeto(x)) return { ...d };
  const activo = x.activo === true;
  const diasAntes = entero(x.diasAntes, 1, 15) ? x.diasAntes : d.diasAntes;
  const { diasAmable, diasFirme, diasAnalista } = x;
  // Los escalones tienen que crecer: amable < firme < aviso al analista. Si no, vuelven los tres a los de fábrica.
  if (entero(diasAmable, 1, 60) && entero(diasFirme, 1, 90) && entero(diasAnalista, 1, 120) && diasAmable < diasFirme && diasFirme < diasAnalista) {
    return { activo, diasAntes, diasAmable, diasFirme, diasAnalista };
  }
  return { activo, diasAntes, diasAmable: d.diasAmable, diasFirme: d.diasFirme, diasAnalista: d.diasAnalista };
}

/** Lo que había guardado. Nunca lanza: cada campo roto cae en su valor por defecto. */
export function leerConfigs(crudo: unknown): ConfigsAgentes {
  const d = CONFIGS_PREDETERMINADAS;
  if (!esObjeto(crudo)) return { prestamista: { ...d.prestamista }, cobranza: { ...d.cobranza }, resumenDiario: { ...d.resumenDiario } };
  const p = esObjeto(crudo.prestamista) ? crudo.prestamista : {};
  const r = esObjeto(crudo.resumenDiario) ? crudo.resumenDiario : {};
  return {
    prestamista: { activo: p.activo === true, dia: entero(p.dia, DIA_MINIMO, DIA_MAXIMO) ? p.dia : d.prestamista.dia },
    cobranza: leerCobranza(crudo.cobranza),
    resumenDiario: { activo: r.activo === true, hora: entero(r.hora, 0, 23) ? r.hora : d.resumenDiario.hora },
  };
}

/** El primer día `dia` del mes que sea posterior a la fecha de los datos. `dia` va de 1 a 28, así que existe en todos los meses. */
export function proximaEjecucionMensual(dia: number, fecha: FechaISO): FechaISO {
  let anio = Number(fecha.slice(0, 4));
  let mes = Number(fecha.slice(5, 7));
  const armar = (): FechaISO => `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
  if (armar() <= fecha) {
    mes += 1;
    if (mes > 12) {
      mes = 1;
      anio += 1;
    }
  }
  return armar();
}

export type Ejecucion = { fecha: FechaISO; hora: number | null };

/**
 * Cuándo corre el agente la próxima vez, o null si está apagado. `diasClientes` son los días de envío de los comercios con el informe
 * mensual activo (el agente 1 guarda su día por comercio): corre el primero que llegue.
 */
export function proximaEjecucion(agente: AgenteId, configs: ConfigsAgentes, fecha: FechaISO, diasClientes: readonly number[]): Ejecucion | null {
  switch (agente) {
    case 'informe_cliente': {
      if (diasClientes.length === 0) return null;
      return { fecha: diasClientes.map((d) => proximaEjecucionMensual(d, fecha)).sort()[0]!, hora: null };
    }
    case 'informe_prestamista':
      return configs.prestamista.activo ? { fecha: proximaEjecucionMensual(configs.prestamista.dia, fecha), hora: null } : null;
    case 'cobranza':
      return configs.cobranza.activo ? { fecha: sumarDias(fecha, 1), hora: null } : null;
    case 'resumen_diario':
      return configs.resumenDiario.activo ? { fecha: sumarDias(fecha, 1), hora: configs.resumenDiario.hora } : null;
  }
}
