// La llamada a la API de Claude que comparten el análisis (D121) y los mensajes de los agentes (D125). Corre SOLO en el
// servidor: la clave sale de ANTHROPIC_API_KEY y nunca va al navegador. `fetch` directo, sin SDK.
//
// Ante cualquier fallo devuelve null y queda el motivo en el registro: quien llama usa su respaldo. Lo que Claude redacta se guarda
// y se reutiliza: no se paga dos veces y todos ven lo mismo.

import { createHash } from 'node:crypto';
import { leerRedaccion, type MotivoDeRechazo, type Redaccion } from '../../core/redaccion.ts';
import type { AlmacenTextos } from '../interfaces.ts';

export const MODELO = 'claude-haiku-5-5';
const URL_API = 'https://api.anthropic.com/v1/messages';
const VERSION_API = '2026-10-21';
const TIEMPO_MAXIMO_MS = 15_000;
/** Cuánto se recuerda un fallo antes de volver a llamar: no se insiste contra una API caída. */
const ESPERA_TRAS_FALLO_MS = 5 * 60_000;

const ESQUEMA = {
  type: 'object',
  properties: {
    titular: { type: 'string' },
    puntos: { type: 'array', items: { type: 'string' } },
    recomendacion: { anyOf: [{ type: 'string' }, { type: 'null' }] },
  },
  required: ['titular', 'puntos', 'recomendacion'],
  additionalProperties: false,
};

export type MotivoDeRespaldo = 'sin_clave' | 'tiempo_agotado' | 'error_de_red' | 'error_http' | 'respuesta_incompleta' | 'respuesta_invalida' | MotivoDeRechazo;

export type OpcionesClaude = {
  almacen: AlmacenTextos;
  apiKey?: () => string | undefined;
  fetch?: typeof fetch;
  timeoutMs?: number;
  ahora?: () => number;
  registrar?: (motivo: MotivoDeRespaldo, detalle: string) => void;
};

export type Encargo = {
  /** Para qué y para quién es: parte de la clave con la que se guarda. */
  sobre: string;
  borrador: Redaccion;
  instrucciones: string;
  rechazo: (redaccion: Redaccion) => MotivoDeRechazo | null;
};

class Fallo extends Error {
  readonly motivo: MotivoDeRespaldo;
  constructor(motivo: MotivoDeRespaldo, detalle = '') {
    super(detalle);
    this.motivo = motivo;
  }
}

const registrarEnConsola = (motivo: MotivoDeRespaldo, detalle: string): void => console.warn(`[claude] se usa el texto de demostración o la plantilla: ${motivo}${detalle === '' ? '' : ` (${detalle})`}`);

export const claveDeApi = (): string | undefined => process.env.ANTHROPIC_API_KEY;

export function redactorClaude({
  almacen,
  apiKey = claveDeApi,
  // Se resuelve en cada llamada, no al crear el proveedor.
  fetch: pedir = (url, init) => globalThis.fetch(url, init),
  timeoutMs = TIEMPO_MAXIMO_MS,
  ahora = () => Date.now(),
  registrar = registrarEnConsola,
}: OpcionesClaude, prefijo: string): (encargo: Encargo) => Promise<Redaccion | null> {
  const enCurso = new Map<string, Promise<Redaccion | null>>();
  const fallosHasta = new Map<string, number>();

  async function llamar({ borrador, instrucciones, rechazo }: Encargo, clave: string): Promise<Redaccion> {
    const corte = new AbortController();
    const reloj = setTimeout(() => corte.abort(), timeoutMs);
    try {
      const r = await pedir(URL_API, {
        method: 'POST',
        cache: 'no-store',
        signal: corte.signal,
        headers: { 'content-type': 'application/json', 'x-api-key': clave, 'anthropic-version': VERSION_API },
        body: JSON.stringify({
          model: MODELO,
          max_tokens: 4000,
          system: instrucciones,
          messages: [{ role: 'user', content: JSON.stringify(borrador) }],
          output_config: { effort: 'low', format: { type: 'json_schema', schema: ESQUEMA } },
        }),
      });
      if (!r.ok) throw new Fallo('error_http', `HTTP ${r.status}`);
      const cuerpo = (await r.json()) as { stop_reason?: unknown; content?: { type?: unknown; text?: unknown }[] };
      if (cuerpo.stop_reason !== 'end_turn') throw new Fallo('respuesta_incompleta', `stop_reason ${String(cuerpo.stop_reason)}`);
      const texto = cuerpo.content?.find((b) => b.type === 'text')?.text;
      const redaccion = leerRedaccion(JSON.parse(String(texto)), borrador);
      if (redaccion === null) throw new Fallo('respuesta_invalida');
      const motivo = rechazo(redaccion);
      if (motivo !== null) throw new Fallo(motivo);
      return redaccion;
    } catch (error) {
      if (error instanceof Fallo) throw error;
      if (corte.signal.aborted) throw new Fallo('tiempo_agotado', `${timeoutMs} ms`);
      if (error instanceof SyntaxError) throw new Fallo('respuesta_invalida');
      throw new Fallo('error_de_red');
    } finally {
      clearTimeout(reloj);
    }
  }

  /** Lo guardado si sigue valiendo; si no, se pide una vez. */
  async function generar(id: string, encargo: Encargo): Promise<Redaccion | null> {
    try {
      const guardada = leerRedaccion(await almacen.leer(id), encargo.borrador);
      if (guardada !== null && encargo.rechazo(guardada) === null) return guardada;
    } catch {
      // Sin almacén se sigue: se vuelve a pedir.
    }
    const clave = apiKey()?.trim();
    if (!clave) {
      registrar('sin_clave', '');
      return null;
    }
    if (ahora() < (fallosHasta.get(id) ?? 0)) return null;
    let redaccion: Redaccion;
    try {
      redaccion = await llamar(encargo, clave);
    } catch (error) {
      const fallo = error instanceof Fallo ? error : new Fallo('error_de_red');
      fallosHasta.set(id, ahora() + ESPERA_TRAS_FALLO_MS);
      registrar(fallo.motivo, fallo.message);
      return null;
    }
    try {
      await almacen.guardar(id, redaccion);
    } catch {
      // Sin almacén se muestra igual; el próximo pedido lo genera de nuevo.
    }
    return redaccion;
  }

  /** Una sola llamada por contenido: la clave cambia cuando cambian las cifras, el destinatario, el período o el modelo. */
  return (encargo) => {
    const id = `${prefijo}:${MODELO}:${encargo.sobre}:${createHash('sha256').update(JSON.stringify(encargo.borrador)).digest('hex')}`;
    const pendiente = enCurso.get(id) ?? generar(id, encargo).finally(() => enCurso.delete(id));
    enCurso.set(id, pendiente);
    return pendiente;
  };
}
