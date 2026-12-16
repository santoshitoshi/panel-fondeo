// Filtros por agente de la bandeja de aprobación (D89). Lógica pura.
// Un mensaje combinado cuenta en cada agente que lo forma, así que la suma de los filtros puede pasar a "Todos".

import type { AgenteId } from './agentes.ts';
import { PARTES, type ParteMensaje } from './bandeja.ts';

export const FILTROS_BANDEJA = [
  { id: 'todos', etiqueta: 'Todos' },
  { id: 'informe_cliente', etiqueta: 'Informe mensual' },
  { id: 'cobranza', etiqueta: 'Cobranza' },
  { id: 'informe_prestamista', etiqueta: 'Prestamista' },
] as const satisfies readonly { id: 'todos' | AgenteId; etiqueta: string }[];

export type FiltroBandeja = (typeof FILTROS_BANDEJA)[number]['id'];

/** Cuántas filas se ven antes de "Ver todas". */
export const FILAS_VISIBLES = 8;

type ConAgentes = { agentes: readonly AgenteId[] };

export function filtrarFilas<F extends ConAgentes>(filas: readonly F[], filtro: FiltroBandeja): F[] {
  return filas.filter((f) => filtro === 'todos' || f.agentes.includes(filtro));
}

export function conteoPorFiltro(filas: readonly ConAgentes[]): Record<FiltroBandeja, number> {
  return Object.fromEntries(FILTROS_BANDEJA.map(({ id }) => [id, filtrarFilas(filas, id).length])) as Record<FiltroBandeja, number>;
}

export function recortarFilas<T>(filas: readonly T[], expandida: boolean): { visibles: T[]; ocultas: number } {
  const visibles = expandida ? [...filas] : filas.slice(0, FILAS_VISIBLES);
  return { visibles, ocultas: filas.length - visibles.length };
}

// Aprobación en lote: se cuenta lo que sale (un mensaje puede llevar varios contenidos) antes de confirmar.

export type ResumenAprobacion = {
  mensajes: number;
  clientes: number;
  /** Correos que no van a un cliente: el informe al prestamista. */
  internos: number;
  /** En el orden fijo de `PARTES`, sin los que no van. */
  contenidos: { parte: ParteMensaje; cantidad: number }[];
};

export function resumenDeAprobacion(filas: readonly { clienteId: string | null; partes: readonly ParteMensaje[] }[]): ResumenAprobacion {
  return {
    mensajes: filas.length,
    clientes: new Set(filas.flatMap((f) => (f.clienteId === null ? [] : [f.clienteId]))).size,
    internos: filas.filter((f) => f.clienteId === null).length,
    contenidos: PARTES.map((parte) => ({ parte, cantidad: filas.filter((f) => f.partes.includes(parte)).length })).filter((c) => c.cantidad > 0),
  };
}

const NOMBRE_CONTENIDO: Record<ParteMensaje, readonly [string, string]> = {
  informe_mensual: ['informe mensual', 'informes mensuales'],
  informe_prestamista: ['informe al prestamista', 'informes al prestamista'],
  recordatorio: ['recordatorio de cuota', 'recordatorios de cuota'],
  amable: ['aviso amable', 'avisos amables'],
  firme: ['aviso firme', 'avisos firmes'],
};
const ES_COBRANZA: readonly ParteMensaje[] = ['recordatorio', 'amable', 'firme'];
/** El contenido que el nombre del filtro ya dice: no hace falta aclararlo en el botón. */
const PROPIO_DEL_FILTRO: Record<FiltroBandeja, readonly ParteMensaje[]> = {
  todos: [], informe_cliente: ['informe_mensual'], cobranza: ES_COBRANZA, informe_prestamista: ['informe_prestamista'],
};

const contar = (n: number, [uno, varios]: readonly [string, string]): string => `${n} ${n === 1 ? uno : varios}`;
const enumerar = (p: readonly string[]): string => (p.length < 2 ? p.join('') : `${p.slice(0, -1).join(', ')} y ${p.at(-1)}`);
const mensajes = (n: number): string => contar(n, ['mensaje', 'mensajes']);

/** "Aprobar 5 mensajes (incluyen 5 informes mensuales)". En el botón, los tres escalones de cobranza van juntos. */
export function textoBotonAprobar(filtro: FiltroBandeja, r: ResumenAprobacion): string {
  const extra = r.contenidos.filter((c) => !PROPIO_DEL_FILTRO[filtro].includes(c.parte));
  const cobranza = extra.filter((c) => ES_COBRANZA.includes(c.parte)).reduce((n, c) => n + c.cantidad, 0);
  const de = (parte: ParteMensaje) => extra.filter((c) => c.parte === parte).map((c) => contar(c.cantidad, NOMBRE_CONTENIDO[parte]));
  const partes = [
    ...de('informe_mensual'),
    ...(cobranza === 0 ? [] : [contar(cobranza, ['aviso de cobranza', 'avisos de cobranza'])]),
    ...de('informe_prestamista'),
  ];
  const aclaracion = partes.length === 0 ? '' : ` (${r.mensajes === 1 ? 'incluye' : 'incluyen'} ${enumerar(partes)})`;
  return `Aprobar ${mensajes(r.mensajes)}${aclaracion}`;
}

export function textoConfirmacion(r: ResumenAprobacion): { titulo: string; destino: string; contenidos: string[] } {
  const aClientes = r.clientes === 0 ? [] : [`${mensajes(r.mensajes - r.internos)} a ${contar(r.clientes, ['cliente', 'clientes'])}`];
  const aInternos = r.internos === 0 ? [] : [`${contar(r.internos, ['correo interno', 'correos internos'])} al prestamista`];
  return {
    titulo: `¿Aprobar ${mensajes(r.mensajes)}?`,
    destino: `${enumerar([...aClientes, ...aInternos])}.`,
    contenidos: r.contenidos.map((c) => contar(c.cantidad, NOMBRE_CONTENIDO[c.parte])),
  };
}
