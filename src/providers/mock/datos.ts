// Generador determinístico de datos de prueba (misma semilla = mismos datos).
// Escenarios incluidos a propósito, para que los tests y la demo tengan algo que detectar:
//   - c-salon:       caída de ventas de ~40% en los últimos 14 días  -> debe disparar ALERTA.
//   - c-restaurante: deposita ~25% menos del efectivo vendido en las últimas 3 semanas
//                    -> debe aparecer como DIFERENCIA en la conciliación.
//   - c-lavadero y c-ganaderia: sanos (sin alertas ni diferencias).
// Reglas de depósito simuladas:
//   - tarjeta/online: se liquidan al día siguiente, descontando 3% de comisión.
//   - efectivo: se deposita todo junto cada lunes (lo vendido de lunes a domingo anterior).

import type { Centavos, Cliente, Deposito, FechaISO, Venta } from '../../domain/types.ts';

export const FECHA_FIN: FechaISO = '2026-12-13'; // último día con datos
export const DIAS = 120;
export const COMISION_TARJETA = 0.03;

export const CLIENTES: Cliente[] = [
  { id: 'c-lavadero', nombre: 'Lavadero Burbujas', rubro: 'lavadero',
    prestamo: { montoOtorgado: 1_500_000, cuotaSemanal: 450_00, fechaInicio: '2026-09-01' } },
  { id: 'c-salon', nombre: 'Salón Bella Vista', rubro: 'salon',
    prestamo: { montoOtorgado: 800_000, cuotaSemanal: 300_00, fechaInicio: '2026-08-15' } },
  { id: 'c-restaurante', nombre: 'Restaurante El Coquí', rubro: 'restaurante',
    prestamo: { montoOtorgado: 2_500_000, cuotaSemanal: 900_00, fechaInicio: '2026-07-01' } },
  { id: 'c-ganaderia', nombre: 'Finca Los Robles', rubro: 'ganaderia',
    prestamo: { montoOtorgado: 4_000_000, cuotaSemanal: 1_200_00, fechaInicio: '2026-06-01' } },
];

// Venta diaria base (centavos) y factor por día de semana (0 = domingo).
const PERFIL: Record<string, { base: Centavos; semana: number[]; webShare: number; efectivoShare: number }> = {
  'c-lavadero':    { base: 650_00,  semana: [1.4, 0.7, 0.8, 0.8, 0.9, 1.2, 1.6], webShare: 0.10, efectivoShare: 0.45 },
  'c-salon':       { base: 520_00,  semana: [0.0, 0.6, 0.9, 1.0, 1.1, 1.4, 1.6], webShare: 0.25, efectivoShare: 0.30 },
  'c-restaurante': { base: 1400_00, semana: [1.5, 0.6, 0.8, 0.9, 1.0, 1.4, 1.7], webShare: 0.20, efectivoShare: 0.40 },
  'c-ganaderia':   { base: 900_00,  semana: [0.2, 1.1, 1.0, 1.0, 1.1, 1.2, 0.6], webShare: 0.05, efectivoShare: 0.20 },
};

// PRNG mulberry32: determinístico y sin dependencias.
function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sumarDias(fecha: FechaISO, n: number): FechaISO {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function diaSemana(fecha: FechaISO): number {
  return new Date(`${fecha}T00:00:00Z`).getUTCDay();
}

function generar(): { ventas: Venta[]; depositos: Deposito[] } {
  const ventas: Venta[] = [];
  const depositos: Deposito[] = [];
  const inicio = sumarDias(FECHA_FIN, -(DIAS - 1));

  CLIENTES.forEach((cliente, ci) => {
    const perfil = PERFIL[cliente.id]!;
    const rnd = prng(1000 + ci);
    let efectivoSemana = 0;
    let n = 0;

    for (let i = 0; i < DIAS; i++) {
      const fecha = sumarDias(inicio, i);
      const dow = diaSemana(fecha);
      const diasAlFinal = DIAS - 1 - i;

      // Lunes: depósito del efectivo de la semana anterior.
      if (dow === 1 && efectivoSemana > 0) {
        let monto = efectivoSemana;
        if (cliente.id === 'c-restaurante' && diasAlFinal < 21) monto = Math.round(monto * 0.75);
        depositos.push({ id: `${cliente.id}-d${depositos.length}`, clienteId: cliente.id, fecha, monto, origen: 'efectivo' });
        efectivoSemana = 0;
      }

      let factor = perfil.semana[dow]! * (0.85 + rnd() * 0.3);
      if (cliente.id === 'c-salon' && diasAlFinal < 14) factor *= 0.6;
      const totalDia = Math.round(perfil.base * factor);
      if (totalDia <= 0) continue;

      // Partir el total del día en 3-8 ventas.
      const cantidad = 3 + Math.floor(rnd() * 6);
      let restante = totalDia;
      let tarjetasDia = 0;
      for (let k = 0; k < cantidad; k++) {
        const monto = k === cantidad - 1 ? restante : Math.max(1, Math.round((totalDia / cantidad) * (0.6 + rnd() * 0.8)));
        const montoFinal = Math.min(monto, restante);
        if (montoFinal <= 0) break;
        restante -= montoFinal;
        const r = rnd();
        const canal = r < perfil.webShare ? 'web' : 'caja';
        const medio = canal === 'web' ? 'online' : rnd() < perfil.efectivoShare / (1 - perfil.webShare) ? 'efectivo' : 'tarjeta';
        ventas.push({ id: `${cliente.id}-v${n++}`, clienteId: cliente.id, fecha, monto: montoFinal, canal, medio });
        if (medio === 'efectivo') efectivoSemana += montoFinal;
        else tarjetasDia += montoFinal;
      }

      // Liquidación de tarjetas/online al día siguiente, neta de comisión (si cae dentro del período).
      if (tarjetasDia > 0 && diasAlFinal > 0) {
        depositos.push({
          id: `${cliente.id}-d${depositos.length}`, clienteId: cliente.id, fecha: sumarDias(fecha, 1),
          monto: Math.round(tarjetasDia * (1 - COMISION_TARJETA)), origen: 'liquidacion_tarjetas',
        });
      }
    }
  });

  return { ventas, depositos };
}

export const DATOS = generar();
