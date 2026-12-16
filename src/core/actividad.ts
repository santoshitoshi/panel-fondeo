// Registro de actividad único de los agentes (D87): qué agente, qué hizo, cuándo y quién lo preparó y lo aprobó. Lógica pura.
//
// Vive en el navegador (igual que el historial de envíos, D71): sirve para la demostración, no es un registro de auditoría real.
// Quien aprueba lo informa el servidor desde la cookie firmada, no el navegador.

import type { FechaISO } from '../domain/types.ts';
import { esAgente, type AgenteId } from './agentes.ts';
import { esRol, type Rol } from './permisos.ts';

export type Persona = { usuario: string; rol: Rol };

export type AccionActividad = 'preparado' | 'aprobado_enviado' | 'rechazado' | 'enviado' | 'pospuesto' | 'tarea_analista' | 'entregado';

export const ETIQUETA_ACCION: Readonly<Record<AccionActividad, string>> = {
  preparado: 'Preparado, pendiente de aprobación',
  aprobado_enviado: 'Aprobado y enviado (simulado)',
  rechazado: 'Rechazado',
  enviado: 'Enviado (simulado)',
  pospuesto: 'Pospuesto: ya había un mensaje ese día',
  tarea_analista: 'Aviso al analista',
  entregado: 'Entregado (simulado)',
};

export type RegistroActividad = {
  id: string;
  fecha: FechaISO;
  agente: AgenteId;
  accion: AccionActividad;
  detalle: string;
  clienteId: string | null;
  /** null: no se sabe quién lo preparó (por ejemplo, un informe mensual guardado antes de registrarlo). */
  preparadoPor: Persona | null;
  aprobadoPor: Persona | null;
};

/** Cuántos registros se conservan: los más nuevos. */
export const MAX_ACTIVIDAD = 200;

/** El registro nuevo va primero. No modifica la lista que recibe. */
export const registrar = (lista: readonly RegistroActividad[], nuevo: RegistroActividad): RegistroActividad[] => [nuevo, ...lista].slice(0, MAX_ACTIVIDAD);

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const esAccion = (x: unknown): x is AccionActividad => typeof x === 'string' && Object.hasOwn(ETIQUETA_ACCION, x);
const esFecha = (x: unknown): x is FechaISO => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);

function leerPersona(x: unknown): Persona | null {
  return esObjeto(x) && typeof x.usuario === 'string' && esRol(x.rol) ? { usuario: x.usuario, rol: x.rol } : null;
}

function leerRegistro(x: unknown): RegistroActividad | null {
  if (!esObjeto(x)) return null;
  const { id, fecha, agente, accion, detalle, clienteId } = x;
  if (typeof id !== 'string' || !esFecha(fecha) || !esAgente(agente) || !esAccion(accion) || typeof detalle !== 'string') return null;
  if (clienteId !== null && typeof clienteId !== 'string') return null;
  const preparadoPor = x.preparadoPor === null ? null : leerPersona(x.preparadoPor);
  if (x.preparadoPor !== null && preparadoPor === null) return null;
  const aprobadoPor = x.aprobadoPor === null ? null : leerPersona(x.aprobadoPor);
  if (x.aprobadoPor !== null && aprobadoPor === null) return null;
  return { id, fecha, agente, accion, detalle, clienteId, preparadoPor, aprobadoPor };
}

/** Lo que había guardado, registro por registro: lo inválido se descarta y nunca lanza. */
export const leerActividad = (crudo: unknown): RegistroActividad[] =>
  Array.isArray(crudo) ? crudo.map(leerRegistro).filter((r): r is RegistroActividad => r !== null).slice(0, MAX_ACTIVIDAD) : [];
