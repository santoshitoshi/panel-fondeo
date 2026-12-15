// Período del detalle (D49): 30, 60 o 90 días. Vive en la URL (?periodo=30) y cambia el gráfico, los medios de
// pago y el producto más vendido a la vez. Funciones puras sobre el InformeCliente.

import type { Centavos, MedioPago } from '../domain/types.ts';
import type { InformeCliente } from './informe.ts';
import type { MezclaMedios, ProductoTop, PuntoDiario } from './metricas.ts';

export const PERIODOS = [30, 60, 90] as const;
export type Periodo = (typeof PERIODOS)[number];
export const PERIODO_POR_DEFECTO: Periodo = 90;

/** Lo que cambia con el período; el resto del detalle no depende de él. */
export type DetallePeriodo = {
  mezclaMedios: MezclaMedios | null;
  montosMedios: Record<MedioPago, Centavos> | null;
  productoTop: ProductoTop | null;
};

export type VistaPeriodo = DetallePeriodo & { periodo: Periodo; serie: PuntoDiario[] };

/** Cualquier valor desconocido cae en 90, igual que el orden de un rubro cae en alfabético. */
export function periodoDesdeTexto(texto: string | null | undefined): Periodo {
  return PERIODOS.find((p) => String(p) === texto) ?? PERIODO_POR_DEFECTO;
}

export function vistaDelPeriodo(c: InformeCliente, periodo: Periodo): VistaPeriodo {
  return { periodo, serie: c.serie.slice(-periodo), ...c.porPeriodo[periodo] };
}

/** Un selector por bloque (D50): el gráfico, los medios de pago y el producto más vendido eligen su período por separado. */
export type PeriodosDetalle = { periodo: Periodo; medios: Periodo; producto: Periodo };
export type ClavePeriodo = keyof PeriodosDetalle;
type Consulta = Partial<Record<ClavePeriodo, string | string[] | undefined>>;

const texto = (valor: string | string[] | undefined): string | null => (typeof valor === 'string' ? valor : null);

export function periodosDesdeConsulta(consulta: Consulta): PeriodosDetalle {
  return {
    periodo: periodoDesdeTexto(texto(consulta.periodo)),
    medios: periodoDesdeTexto(texto(consulta.medios)),
    producto: periodoDesdeTexto(texto(consulta.producto)),
  };
}

const CLAVES: ClavePeriodo[] = ['periodo', 'medios', 'producto'];

// Tipo de gráfico de cada tarjeta (D58). También vive en la URL: ?grafico=lineas&graficomedios=dona.
export const TIPOS_VENTAS = ['barras', 'lineas', 'area'] as const;
export type TipoVentas = (typeof TIPOS_VENTAS)[number];
export const TIPOS_MEDIOS = ['barra', 'dona'] as const;
export type TipoMedios = (typeof TIPOS_MEDIOS)[number];
export type TiposGrafico = { grafico: TipoVentas; graficomedios: TipoMedios };
export type ClaveTipo = keyof TiposGrafico;
export const TIPOS_POR_DEFECTO: TiposGrafico = { grafico: 'barras', graficomedios: 'barra' };
const CLAVES_TIPO: ClaveTipo[] = ['grafico', 'graficomedios'];

const ETIQUETAS_TIPO: Record<TipoVentas | TipoMedios, string> = { barras: 'Barras', lineas: 'Líneas', area: 'Área', barra: 'Barra', dona: 'Dona' };
export const etiquetaTipo = (tipo: TipoVentas | TipoMedios): string => ETIQUETAS_TIPO[tipo];

export function tiposDesdeConsulta(consulta: Partial<Record<ClaveTipo, string | string[] | undefined>>): TiposGrafico {
  return {
    grafico: TIPOS_VENTAS.find((t) => t === texto(consulta.grafico)) ?? TIPOS_POR_DEFECTO.grafico,
    graficomedios: TIPOS_MEDIOS.find((t) => t === texto(consulta.graficomedios)) ?? TIPOS_POR_DEFECTO.graficomedios,
  };
}

/** Query string con todo el estado del detalle: lo que está en su valor por defecto se omite, salvo lo que se toca. */
function armarConsulta(periodos: PeriodosDetalle, tipos: TiposGrafico, tocada: string): string {
  const partes = [
    ...CLAVES.filter((k) => k === tocada || periodos[k] !== PERIODO_POR_DEFECTO).map((k) => `${k}=${periodos[k]}`),
    ...CLAVES_TIPO.filter((k) => k === tocada || tipos[k] !== TIPOS_POR_DEFECTO[k]).map((k) => `${k}=${tipos[k]}`),
  ];
  return `?${partes.join('&')}`;
}

/** Query string que cambia un selector de período y conserva los otros y los tipos de gráfico. */
export function consultaPeriodos(actual: PeriodosDetalle, clave: ClavePeriodo, valor: Periodo, tipos: TiposGrafico = TIPOS_POR_DEFECTO): string {
  return armarConsulta({ ...actual, [clave]: valor }, tipos, clave);
}

/** Query string que cambia un tipo de gráfico y conserva los períodos y el otro tipo. */
export function consultaTipos<C extends ClaveTipo>(periodos: PeriodosDetalle, actual: TiposGrafico, clave: C, valor: TiposGrafico[C]): string {
  return armarConsulta(periodos, { ...actual, [clave]: valor }, clave);
}
