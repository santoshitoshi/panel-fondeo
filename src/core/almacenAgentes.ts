// Lo que la sección "Agentes" guarda en el navegador (D87): configuración de los agentes nuevos, último resultado de cada uno,
// la bandeja de aprobación y el registro de actividad. Un solo almacén, `panel-fondeo:agentes:v1`. Lógica pura.
//
// La configuración y el historial del informe mensual NO están acá: siguen en `Guardado` por comercio (D63).
// Es texto que cualquiera puede editar o que puede venir de otra versión, así que `leerAlmacen` valida todo y nunca lanza.

import type { FechaISO } from '../domain/types.ts';
import { leerActividad, type RegistroActividad } from './actividad.ts';
import { CONFIGS_PREDETERMINADAS, esAgente, leerConfigs, type AgenteId, type ConfigsAgentes } from './agentes.ts';
import { leerBandeja, type ItemBandeja } from './bandeja.ts';

export const CLAVE_ALMACEN = 'panel-fondeo:agentes:v1';
const VERSION = 1;

export type TonoResultado = 'ok' | 'pendiente' | 'vacio' | 'error';
export type UltimoResultado = { fecha: FechaISO; texto: string; tono: TonoResultado };

export type AlmacenAgentes = {
  configs: ConfigsAgentes;
  ultimos: Partial<Record<AgenteId, UltimoResultado>>;
  /** Fechas de datos en que se ejecutó cada agente (D106). */
  ejecuciones: Partial<Record<AgenteId, FechaISO[]>>;
  bandeja: ItemBandeja[];
  actividad: RegistroActividad[];
};

export const ALMACEN_VACIO: AlmacenAgentes = { configs: CONFIGS_PREDETERMINADAS, ultimos: {}, ejecuciones: {}, bandeja: [], actividad: [] };

const vacio = (): AlmacenAgentes => ({ configs: leerConfigs(null), ultimos: {}, ejecuciones: {}, bandeja: [], actividad: [] });
const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const TONOS: readonly unknown[] = ['ok', 'pendiente', 'vacio', 'error'];

function leerUltimos(x: unknown): AlmacenAgentes['ultimos'] {
  const r: AlmacenAgentes['ultimos'] = {};
  if (!esObjeto(x)) return r;
  for (const [id, v] of Object.entries(x)) {
    if (!esAgente(id) || !esObjeto(v)) continue;
    if (typeof v.fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.fecha) && typeof v.texto === 'string' && TONOS.includes(v.tono)) {
      r[id] = { fecha: v.fecha, texto: v.texto, tono: v.tono as TonoResultado };
    }
  }
  return r;
}

function leerEjecuciones(x: unknown): AlmacenAgentes['ejecuciones'] {
  const r: AlmacenAgentes['ejecuciones'] = {};
  if (!esObjeto(x)) return r;
  for (const [id, v] of Object.entries(x)) {
    if (!esAgente(id) || !Array.isArray(v)) continue;
    r[id] = v.filter((f): f is string => typeof f === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f));
  }
  return r;
}

export function leerAlmacen(texto: string | null): AlmacenAgentes {
  if (texto === null) return vacio();
  let crudo: unknown;
  try {
    crudo = JSON.parse(texto);
  } catch {
    return vacio();
  }
  if (!esObjeto(crudo) || crudo.version !== VERSION) return vacio();
  return { configs: leerConfigs(crudo.configs), ultimos: leerUltimos(crudo.ultimos), ejecuciones: leerEjecuciones(crudo.ejecuciones), bandeja: leerBandeja(crudo.bandeja), actividad: leerActividad(crudo.actividad) };
}

export const serializarAlmacen = (a: AlmacenAgentes): string => JSON.stringify({ version: VERSION, ...a });
