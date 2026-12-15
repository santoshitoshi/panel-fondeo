'use server';

import type { AnalisisMensual } from '../../core/analisisDemo.ts';
import { analizarMes, cargarCartera } from '../datos/cargarCartera.ts';

export type ResultadoAnalisis = { ok: true; analisis: AnalisisMensual } | { ok: false; error: string };

/**
 * Análisis mensual de un comercio, pedido desde el panel "Informe IA" (D62). Acción de servidor: el proveedor
 * (hoy el demo, mañana la API de Claude con su clave) nunca corre en el navegador. El proxy ya exige sesión.
 */
export async function analizarMesDelComercio(clienteId: string, mes: string): Promise<ResultadoAnalisis> {
  if (typeof clienteId !== 'string' || typeof mes !== 'string') return { ok: false, error: 'Pedido inválido.' };
  const { clientes } = await cargarCartera();
  const informe = clientes.find((c) => c.clienteId === clienteId);
  if (!informe) return { ok: false, error: 'No encontramos ese comercio.' };
  if (!informe.meses.some((m) => m.mes === mes)) return { ok: false, error: 'No hay datos completos de ese mes.' };
  try {
    return { ok: true, analisis: await analizarMes(informe, mes) };
  } catch {
    return { ok: false, error: 'No pudimos armar el análisis. Intenta de nuevo.' };
  }
}
