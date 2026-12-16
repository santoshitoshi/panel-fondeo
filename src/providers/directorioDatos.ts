import { join } from 'node:path';

/**
 * Dónde escribe `almacenEnArchivos`. En Vercel el proyecto es de solo lectura y solo se puede escribir en la carpeta temporal,
 * que es de cada instancia y se borra cuando quiere (D129).
 */
export function directorioDeDatos(env: Record<string, string | undefined>, proyecto: string, temporal: string): string {
  return env.VERCEL ? join(temporal, 'panel-fondeo') : join(proyecto, '.datos');
}
