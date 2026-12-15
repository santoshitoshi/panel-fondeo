// Color de cada casilla de punto en la pestaña "Análisis mensual" del Informe IA del comercio (D77). Función pura: la UI solo pinta.

import type { TemaPunto, ValorClave } from './analisisDemo.ts';

export type Matiz = 'indigo' | 'cian' | 'violeta' | 'verde' | 'ambar' | 'rojo' | 'gris';

const SEMANTICO: Record<ValorClave['tono'], Matiz | null> = { positivo: 'verde', atencion: 'ambar', riesgo: 'rojo', neutro: null };

/** Ventas: índigo (o el tono semántico). Canal: cian. Producto: violeta. Pagos y alertas: el tono (gris si es neutro). */
export function matizDelPunto(tema: TemaPunto, tono: ValorClave['tono']): Matiz {
  switch (tema) {
    case 'ventas': return SEMANTICO[tono] ?? 'indigo';
    case 'canal': return 'cian';
    case 'producto': return 'violeta';
    case 'pagos':
    case 'alertas': return SEMANTICO[tono] ?? 'gris';
  }
}
