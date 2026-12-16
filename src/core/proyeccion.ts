// Proyección de ventas y de cobertura de cuota (D32). Función pura. Es una estimación, no una promesa:
// la única temporada es la del sector (D134), no modela feriados, y la UI la rotula como tal.
//
// Método: se toman las últimas semanas de 7 días que terminan en el corte (la semana 0 es la más reciente,
// la misma ventana móvil que usa la cobertura, D19). La proyección central es el promedio ponderado de las
// últimas 4 con pesos 4-3-2-1: lo reciente pesa más, así una caída de hace dos semanas se nota. No se
// extrapola tendencia: con datos diarios ruidosos daría resultados absurdos. La banda va de la peor a la
// mejor semana de las últimas 8 (o de las que haya, mínimo 4). El horizonte es de 4 semanas.
//
// Temporada (D134): a cada día vendido se le quita su factor (queda "como en temporada alta"), se promedia así, y a
// cada día proyectado se le vuelve a poner el suyo. Sin temporada los dos pasos no cambian nada.

import type { Centavos, FechaISO, RangoFechas, Venta } from '../domain/types.ts';
import { sumarDias } from '../domain/fechas.ts';
import { estadoCobertura, type Estado } from './alertas.ts';
import { totalVentas } from './metricas.ts';
import { factorEstacional, sumaDeFactores, type Temporada } from './estacionalidad.ts';
import type { ResumenPrestamo } from './prestamo.ts';

export const SEMANAS_PROYECCION = 4;
/** Del más reciente al más viejo. */
export const PESOS_SEMANAS: readonly number[] = [4, 3, 2, 1];
export const SEMANAS_BANDA = 8;

export type SemanaVendida = { hasta: FechaISO; total: Centavos };
export type VentasEstimadas = { central: Centavos; bajo: Centavos; alto: Centavos };

/** a / b al entero más cercano, el medio hacia arriba, sin float. */
const dividir = (a: number, b: number): number => Math.floor((2 * a + b) / (2 * b));
/** Ventas de `dias` días después de `corte`, a partir de una semana de temporada alta. */
const ventasEnDias = (semanalAlta: Centavos, temporada: Temporada | null, corte: FechaISO, dias: number): Centavos =>
  dividir(semanalAlta * sumaDeFactores(temporada, corte, dias), 700);

export type Proyeccion = {
  /** Cuántas semanas hacia adelante rige la estimación (todas con el mismo valor). */
  semanasProyectadas: number;
  /** Ventas por semana de las últimas semanas, de la más vieja a la más nueva. */
  historial: SemanaVendida[];
  /** Ventas semanales estimadas: el promedio de las semanas proyectadas. `bajo` y `alto` parten de la peor y la mejor del historial. */
  ventasSemanales: VentasEstimadas;
  /** Las mismas cifras llevadas a temporada alta; sin temporada son iguales a `ventasSemanales`. */
  base: VentasEstimadas;
  temporada: Temporada | null;
  /** Ventas semanales estimadas / cuota semanal. */
  cobertura: { central: number; bajo: number; alto: number };
  /** Estado que tendría la cobertura estimada (mismos cortes que la alerta, D21). */
  estadoCentral: Estado;
  estadoBajo: Estado;
};

/** null si los datos no cubren las 4 semanas completas que pesan en la proyección. */
export function proyectar(ventas: readonly Venta[], cuotaSemanal: Centavos, rango: RangoFechas, temporada: Temporada | null = null): Proyeccion | null {
  if (!(cuotaSemanal > 0)) throw new RangeError(`la cuota semanal debe ser positiva: ${cuotaSemanal}`);

  const recientesPrimero: SemanaVendida[] = [];
  const enAlta: Centavos[] = []; // cada semana sin su temporada
  for (let i = 0; i < SEMANAS_BANDA; i++) {
    const hasta = sumarDias(rango.hasta, -7 * i);
    const desde = sumarDias(hasta, -6);
    if (desde < rango.desde) break; // semana incompleta: antes de que empiecen los datos
    recientesPrimero.push({ hasta, total: totalVentas(ventas, { desde, hasta }) });
    let semana = 0;
    for (let d = 0; d < 7; d++) {
      const dia = sumarDias(desde, d);
      semana += dividir(totalVentas(ventas, { desde: dia, hasta: dia }) * 100, factorEstacional(temporada, dia));
    }
    enAlta.push(semana);
  }
  if (recientesPrimero.length < PESOS_SEMANAS.length) return null;

  const pesoTotal = PESOS_SEMANAS.reduce((s, p) => s + p, 0);
  const ponderado = PESOS_SEMANAS.reduce((s, peso, i) => s + peso * enAlta[i]!, 0);
  const base = { central: dividir(ponderado, pesoTotal), bajo: Math.min(...enAlta), alto: Math.max(...enAlta) };
  const porSemana = (alta: Centavos) => dividir(ventasEnDias(alta, temporada, rango.hasta, 7 * SEMANAS_PROYECCION), SEMANAS_PROYECCION);
  const central = porSemana(base.central);
  const bajo = porSemana(base.bajo);
  const alto = porSemana(base.alto);

  const cobertura = { central: central / cuotaSemanal, bajo: bajo / cuotaSemanal, alto: alto / cuotaSemanal };
  return {
    semanasProyectadas: SEMANAS_PROYECCION,
    historial: [...recientesPrimero].reverse(),
    ventasSemanales: { central, bajo, alto },
    base,
    temporada,
    cobertura,
    estadoCentral: estadoCobertura(cobertura.central),
    estadoBajo: estadoCobertura(cobertura.bajo),
  };
}

/** Dónde cae `central` entre `bajo` y `alto`, de 0 a 1, para marcarlo en una barra. Sin rango, al medio. */
export function posicionEnRango(bajo: Centavos, central: Centavos, alto: Centavos): number {
  if (alto <= bajo) return 0.5;
  return Math.min(1, Math.max(0, (central - bajo) / (alto - bajo)));
}

// --- Horizonte en días (D62) ---------------------------------------------------------------------------------
// Extiende la misma estimación semanal (central, peor y mejor semana) a 60, 90 o 120 días. No agrega modelo:
// cada día lleva su temporada (D134) y sigue sin tendencia. La banda se abre con los días: la peor y la mejor
// semana valen para todo el horizonte, así que cuanto más lejos, más separadas. Es honesto pero ancho; no es un intervalo estadístico.

export const HORIZONTES = [60, 90, 120] as const;
export type Horizonte = (typeof HORIZONTES)[number];

/** Acumulados hasta `dia` días después del corte. */
export type PuntoProyeccion = {
  dia: number;
  fecha: FechaISO;
  central: Centavos;
  bajo: Centavos;
  alto: Centavos;
  /** Cuotas (con las atrasadas) que vencen hasta ese día, sin pasar del saldo. */
  obligacion: Centavos;
};

export type ProyeccionHorizonte = {
  dias: number;
  hasta: FechaISO;
  /** Ventas acumuladas estimadas en el horizonte. */
  ventas: { central: Centavos; bajo: Centavos; alto: Centavos };
  /** Lo que hay que pagar en el horizonte: cuotas atrasadas más las que vencen, hasta el saldo. */
  obligacion: Centavos;
  /** Ventas proyectadas / obligación. null si no hay nada que pagar. */
  cobertura: { central: number; bajo: number; alto: number } | null;
  estadoCentral: Estado | null;
  estadoBajo: Estado | null;
  saldado: boolean;
  /** Fecha estimada de saldo (D29): supone que de ahora en más paga puntual. null solo si no hay nada que pagar. */
  fechaSaldo: FechaISO | null;
  saldaEnHorizonte: boolean;
  puntos: PuntoProyeccion[];
};

const DIAS_POR_SEMANA = 7;

export function proyectarHorizonte(proyeccion: Proyeccion, prestamo: ResumenPrestamo, corte: FechaISO, dias: number): ProyeccionHorizonte {
  if (!Number.isInteger(dias) || dias < 1) throw new RangeError(`el horizonte debe ser un entero positivo de días: ${dias}`);
  const { central, bajo, alto } = proyeccion.base;
  const enDias = (alta: Centavos, d: number): Centavos => ventasEnDias(alta, proyeccion.temporada, corte, d);
  const obligacionHasta = (d: number): Centavos => prestamo.saldado
    ? 0
    : Math.min(prestamo.saldo, (prestamo.cuotasAtrasadas + Math.floor(d / DIAS_POR_SEMANA)) * prestamo.cuotaSemanal);
  const punto = (dia: number): PuntoProyeccion => ({
    dia, fecha: sumarDias(corte, dia), central: enDias(central, dia), bajo: enDias(bajo, dia), alto: enDias(alto, dia), obligacion: obligacionHasta(dia),
  });
  const dibujados: number[] = [];
  for (let d = 0; d < dias; d += DIAS_POR_SEMANA) dibujados.push(d);
  dibujados.push(dias);

  const ventas = { central: enDias(central, dias), bajo: enDias(bajo, dias), alto: enDias(alto, dias) };
  const obligacion = obligacionHasta(dias);
  const cobertura = obligacion > 0 ? { central: ventas.central / obligacion, bajo: ventas.bajo / obligacion, alto: ventas.alto / obligacion } : null;
  const hasta = sumarDias(corte, dias);
  return {
    dias, hasta, ventas, obligacion, cobertura,
    estadoCentral: cobertura === null ? null : estadoCobertura(cobertura.central),
    estadoBajo: cobertura === null ? null : estadoCobertura(cobertura.bajo),
    saldado: prestamo.saldado,
    fechaSaldo: prestamo.fechaSaldo,
    saldaEnHorizonte: !prestamo.saldado && prestamo.fechaSaldo !== null && prestamo.fechaSaldo <= hasta,
    puntos: dibujados.map(punto),
  };
}
