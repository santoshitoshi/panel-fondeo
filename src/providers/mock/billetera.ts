// Billetera SIMULADA (D84): lee las transferencias cripto que genera el mock; no usa red, nodos ni claves.
// Contrato y cómo conectarla de verdad (fase 2): ver BilleteraProvider en providers/interfaces.ts.

import type { BilleteraProvider } from '../interfaces.ts';
import { DATOS } from './datos.ts';

export const billeteraMock: BilleteraProvider = {
  transferencias: async (clienteId, rango) =>
    DATOS.transferencias.filter((t) => t.clienteId === clienteId && t.fecha >= rango.desde && t.fecha <= rango.hasta).map((t) => ({ ...t })),
};
