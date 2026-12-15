// Bandeja de aprobación única de los agentes (D87). Lógica pura.
//
// Los pendientes del informe mensual al cliente siguen viviendo en el `Guardado` de cada comercio (D63): una sola fuente, que también
// leen el panel del comercio y la Central de envíos. La bandeja los LEE con `itemsDeGuardados`; no los copia. Los pendientes de los
// otros agentes viven en el almacén de agentes. Para el que aprueba, todos son filas de la misma lista.

import type { FechaISO } from '../domain/types.ts';
import { esAgente, type AgenteId } from './agentes.ts';
import type { Mes } from './analisis.ts';
import type { GuardadosPorComercio } from './centralEnvios.ts';
import { CANALES, type CanalEnvio } from './envios.ts';
import { nombreMes } from './formato.ts';

/** Qué lleva un mensaje. Un mensaje del día puede combinar varias partes (informe mensual + recordatorio, por ejemplo). */
export type ParteMensaje = 'informe_mensual' | 'recordatorio' | 'amable' | 'firme' | 'informe_prestamista';
export const PARTES: readonly ParteMensaje[] = ['informe_mensual', 'recordatorio', 'amable', 'firme', 'informe_prestamista'];

export type EstadoItem = 'pendiente' | 'aprobado' | 'rechazado';

export type ItemBandeja = {
  id: string;
  agente: AgenteId;
  /** null si no es para un comercio (el informe al prestamista). */
  clienteId: string | null;
  fecha: FechaISO;
  canal: CanalEnvio;
  partes: ParteMensaje[];
  /** El mes que informa, si lleva informe mensual. */
  mes: Mes | null;
  titulo: string;
  resumen: string;
  estado: EstadoItem;
};

/** Agrega un ítem; si ya hay uno con ese id no lo repite (simular dos veces no duplica). */
export const agregarItem = (items: readonly ItemBandeja[], nuevo: ItemBandeja): ItemBandeja[] =>
  items.some((i) => i.id === nuevo.id) ? [...items] : [nuevo, ...items];

/** Pasa un pendiente a aprobado o rechazado. Lo ya resuelto o inexistente queda igual. */
export const resolverItem = (items: readonly ItemBandeja[], id: string, estado: 'aprobado' | 'rechazado'): ItemBandeja[] =>
  items.map((i) => (i.id === id && i.estado === 'pendiente' ? { ...i, estado } : i));

export const pendientesDeBandeja = (items: readonly ItemBandeja[]): ItemBandeja[] => items.filter((i) => i.estado === 'pendiente');

/** Los envíos mensuales que esperan aprobación en cada comercio, como filas de la bandeja. `nombres` deja afuera lo que no es de la lista. */
export function itemsDeGuardados(guardados: GuardadosPorComercio, nombres: Readonly<Record<string, string>>): ItemBandeja[] {
  return Object.entries(guardados).flatMap(([clienteId, g]) => {
    const nombre = nombres[clienteId];
    if (nombre === undefined) return [];
    return g.historial.filter((e) => e.estado === 'pendiente_aprobacion').map((e): ItemBandeja => ({
      id: `informe_cliente:${clienteId}:${e.id}`, agente: 'informe_cliente', clienteId, fecha: e.fecha, canal: e.canal,
      partes: ['informe_mensual'], mes: e.mes, titulo: nombre, resumen: `Informe de ${nombreMes(e.mes)}`, estado: 'pendiente',
    }));
  });
}

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

function leerItem(x: unknown): ItemBandeja | null {
  if (!esObjeto(x)) return null;
  const { id, agente, clienteId, fecha, canal, partes, mes, titulo, resumen, estado } = x;
  if (typeof id !== 'string' || !esAgente(agente) || (clienteId !== null && typeof clienteId !== 'string')) return null;
  if (typeof fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !CANALES.includes(canal as CanalEnvio)) return null;
  if (!Array.isArray(partes) || partes.length === 0 || !partes.every((p) => (PARTES as readonly unknown[]).includes(p))) return null;
  if (mes !== null && (typeof mes !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(mes))) return null;
  if (typeof titulo !== 'string' || typeof resumen !== 'string') return null;
  if (estado !== 'pendiente' && estado !== 'aprobado' && estado !== 'rechazado') return null;
  return { id, agente, clienteId, fecha, canal: canal as CanalEnvio, partes: partes as ParteMensaje[], mes: mes as Mes | null, titulo, resumen, estado };
}

/** Lo que había guardado, ítem por ítem: lo inválido se descarta y nunca lanza. */
export const leerBandeja = (crudo: unknown): ItemBandeja[] => (Array.isArray(crudo) ? crudo.map(leerItem).filter((i): i is ItemBandeja => i !== null) : []);

/** Cómo se llama cada parte de un mensaje, para mostrarla en la bandeja. */
export const ETIQUETA_PARTE: Readonly<Record<ParteMensaje, string>> = {
  informe_mensual: 'Informe mensual', recordatorio: 'Recordatorio de cuota', amable: 'Aviso amable', firme: 'Aviso firme', informe_prestamista: 'Informe de la cartera',
};
