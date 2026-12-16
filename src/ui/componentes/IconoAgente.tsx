import type { ReactNode } from 'react';
import type { AgenteId } from '../../core/agentes.ts';
import { Trazos } from './Casilla.tsx';

const ICONOS: Record<AgenteId, ReactNode> = {
  informe_cliente: <Trazos><rect x="3.5" y="5.5" width="17" height="13" rx="2.5" /><path d="M4 7.5l8 6 8-6" /></Trazos>,
  informe_prestamista: <Trazos><path d="M3.5 10l8.5-5 8.5 5" /><path d="M5.5 10v7M10 10v7M14 10v7M18.5 10v7M3.5 20h17" /></Trazos>,
  cobranza: <Trazos><path d="M6 10a6 6 0 0 1 12 0c0 6 2.5 7 2.5 7h-17S6 16 6 10z" /><path d="M10 20.5a2.2 2.2 0 0 0 4 0" /></Trazos>,
  resumen_diario: <Trazos><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M8 3v4M16 3v4M9 15l2 2 4-4" /></Trazos>,
};

/** El ícono de cada agente (D87): el mismo en su tarjeta, en la bandeja y en la actividad. */
export const IconoAgente = ({ agente }: { agente: AgenteId }) => <>{ICONOS[agente]}</>;
