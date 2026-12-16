// Envío mensual del informe al cliente: configuración, historial y lectura segura de lo guardado (D63).
// Lógica pura. El panel guarda esto en localStorage (que es texto que cualquiera puede editar o que puede venir
// de una versión vieja), así que `leerGuardado` valida todo y nunca lanza.

import type { FechaISO } from '../domain/types.ts';
import type { Persona } from './actividad.ts';
import type { Mes } from './analisis.ts';
import { esRol } from './permisos.ts';

export type CanalEnvio = 'email' | 'whatsapp';
export const CANALES: readonly CanalEnvio[] = ['email', 'whatsapp'];
export const ETIQUETA_CANAL: Record<CanalEnvio, string> = { email: 'Email', whatsapp: 'WhatsApp' };

export type EstadoEnvio = 'pendiente_aprobacion' | 'enviado_simulado';
export const ETIQUETA_ESTADO_ENVIO: Record<EstadoEnvio, string> = { pendiente_aprobacion: 'Pendiente de aprobación', enviado_simulado: 'Enviado (simulado)' };

/** Dónde guarda el navegador la configuración y el historial de un comercio (lo comparten su panel "Agentes" y la Central de envíos). */
export const claveGuardado = (clienteId: string): string => `panel-fondeo:envio:v1:${clienteId}`;

export const DIA_MINIMO = 1;
/** Hasta el 28 para que el día exista en todos los meses. */
export const DIA_MAXIMO = 28;

export type ConfigEnvio = {
  activo: boolean;
  /** Día del mes en que se envía, de 1 a 28. */
  dia: number;
  canal: CanalEnvio;
  /** Si está activo, el envío espera a que alguien lo apruebe. */
  requiereAprobacion: boolean;
};

export type EntradaHistorial = {
  id: string;
  /** Mes que se informó. */
  mes: Mes;
  canal: CanalEnvio;
  /** A dónde iba (dato ficticio en la demostración). */
  destinatario: string;
  estado: EstadoEnvio;
  /** Cuándo se generó (pendiente) o se envió (enviado). */
  fecha: FechaISO;
  /** Quién lo preparó (D87). Ausente en lo que se guardó antes de registrarlo: no se inventa. */
  preparadoPor?: Persona;
};

export type Guardado = { config: ConfigEnvio; historial: EntradaHistorial[] };

export const CONFIG_PREDETERMINADA: ConfigEnvio = { activo: false, dia: DIA_MINIMO, canal: 'email', requiereAprobacion: true };

const VERSION = 1;
const vacio = (): Guardado => ({ config: { ...CONFIG_PREDETERMINADA }, historial: [] });

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const esCanal = (x: unknown): x is CanalEnvio => x === 'email' || x === 'whatsapp';
const esEstado = (x: unknown): x is EstadoEnvio => x === 'pendiente_aprobacion' || x === 'enviado_simulado';

function leerConfig(x: Record<string, unknown>): ConfigEnvio {
  const { activo, dia, canal, requiereAprobacion } = x;
  return {
    activo: activo === true,
    dia: typeof dia === 'number' && Number.isInteger(dia) && dia >= DIA_MINIMO && dia <= DIA_MAXIMO ? dia : CONFIG_PREDETERMINADA.dia,
    canal: esCanal(canal) ? canal : CONFIG_PREDETERMINADA.canal,
    requiereAprobacion: typeof requiereAprobacion === 'boolean' ? requiereAprobacion : CONFIG_PREDETERMINADA.requiereAprobacion,
  };
}

function leerEntrada(x: unknown): EntradaHistorial | null {
  if (!esObjeto(x)) return null;
  const { id, mes, canal, destinatario, estado, fecha } = x;
  if (typeof id !== 'string' || typeof mes !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) return null;
  if (!esCanal(canal) || typeof destinatario !== 'string' || !esEstado(estado)) return null;
  if (typeof fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return null;
  const p = x.preparadoPor;
  const preparadoPor = esObjeto(p) && typeof p.usuario === 'string' && esRol(p.rol) ? { usuario: p.usuario, rol: p.rol } : null;
  return { id, mes, canal, destinatario, estado, fecha, ...(preparadoPor === null ? {} : { preparadoPor }) };
}

/** Lo que había en localStorage. Cualquier cosa que no sea una versión válida cae en el predeterminado. */
export function leerGuardado(texto: string | null): Guardado {
  if (texto === null) return vacio();
  let crudo: unknown;
  try {
    crudo = JSON.parse(texto);
  } catch {
    return vacio();
  }
  if (!esObjeto(crudo) || crudo.version !== VERSION || !esObjeto(crudo.config) || !Array.isArray(crudo.historial)) return vacio();
  return { config: leerConfig(crudo.config), historial: crudo.historial.map(leerEntrada).filter((e): e is EntradaHistorial => e !== null) };
}

export const serializarGuardado = (g: Guardado): string => JSON.stringify({ version: VERSION, ...g });

/** Un envío por mes y canal: así "simular" varias veces no llena el historial de repetidos. */
export const puedeSimular = (g: Guardado, mes: Mes, canal: CanalEnvio): boolean => !g.historial.some((e) => e.mes === mes && e.canal === canal);

export type DatosEntrada = Pick<EntradaHistorial, 'mes' | 'canal' | 'destinatario' | 'fecha'> & { preparadoPor?: Persona | null | undefined };

/** `preparadoPor` null o ausente no deja marca. */
const conPreparador = (e: DatosEntrada): Omit<DatosEntrada, 'preparadoPor'> & { preparadoPor?: Persona } => {
  const { preparadoPor, ...resto } = e;
  return preparadoPor == null ? resto : { ...resto, preparadoPor };
};

export function agregarPendiente(g: Guardado, e: DatosEntrada, id: string): Guardado {
  return { ...g, historial: [{ id, ...conPreparador(e), estado: 'pendiente_aprobacion' }, ...g.historial] };
}

/** Agrega una entrada ya enviada (cuando no se pide aprobación). */
export function agregarEnviado(g: Guardado, e: DatosEntrada, id: string): Guardado {
  return { ...g, historial: [{ id, ...conPreparador(e), estado: 'enviado_simulado' }, ...g.historial] };
}

/** La entrada pendiente pasa a "Enviado (simulado)". Una entrada que no existe o ya se envió no cambia nada. */
export function aprobar(g: Guardado, id: string, fecha: FechaISO): Guardado {
  if (!g.historial.some((e) => e.id === id && e.estado === 'pendiente_aprobacion')) return g;
  return { ...g, historial: g.historial.map((e) => (e.id === id ? { ...e, estado: 'enviado_simulado', fecha } : e)) };
}

/** Rechazar en la bandeja: quita una entrada pendiente. Lo ya enviado o una entrada que no existe no cambia nada. */
export function descartarPendiente(g: Guardado, id: string): Guardado {
  if (!g.historial.some((e) => e.id === id && e.estado === 'pendiente_aprobacion')) return g;
  return { ...g, historial: g.historial.filter((e) => e.id !== id) };
}
