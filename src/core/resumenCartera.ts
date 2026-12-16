// "Resumen de la cartera" de Inicio (D68): análisis mensual de toda la cartera y su proyección de cobranza a 30, 60 y 90 días.
// Es la implementación de DEMOSTRACIÓN del `AnalisisProvider.resumirCartera`: reglas, sin IA ni red, y así se rotula en pantalla
// y en el PDF. Función pura y determinística. Una implementación con la API de Claude (solo del lado del servidor) devuelve el
// mismo `ResumenCartera`; los números los calcula este núcleo y el modelo solo los explicaría.

import type { Centavos, FechaISO, Sector } from '../domain/types.ts';
import type { Alerta } from './alertas.ts';
import type { Mes } from './analisis.ts';
import { ETIQUETA_DEMO, type ValorClave } from './analisisDemo.ts';
import type { CobranzaCliente } from './cobranza.ts';
import { etiquetaTipoAlerta, formatearCentavos, formatearPorcentaje, formatearVariacion, nombreMes } from './formato.ts';
import type { InformeCartera } from './informe.ts';
import { HORIZONTES_CARTERA, proyectarCobranza, type ProyeccionCobranza } from './proyeccionCartera.ts';
import { etiquetaSector, SECTORES, sectorDeRubro } from './sectores.ts';

export { ETIQUETA_DEMO };

/** Un cambio menor a este umbral se dice "parecido": igual que en el análisis de cada comercio. */
const UMBRAL_CAMBIO = 0.05;
/** Cobranza (cobrado / esperado) bajo la cual el titular pasa a ámbar y a rojo. */
export const UMBRAL_COBRANZA_ATENCION = 0.9;
export const UMBRAL_COBRANZA_RIESGO = 0.75;

export function tonoDeCobranza(porcentaje: number | null): ResumenCartera['tono'] {
  if (porcentaje === null) return 'neutro';
  return porcentaje < UMBRAL_COBRANZA_RIESGO ? 'riesgo' : porcentaje < UMBRAL_COBRANZA_ATENCION ? 'atencion' : 'neutro';
}
const MAX_ACCIONES_RIESGO = 5;

/** Cobranza: verde desde 90%, ámbar desde 75% y rojo debajo (los mismos umbrales del titular). */
function claveCobranza(porcentaje: number | null): ValorClave {
  if (porcentaje === null) return { valor: 'Sin cuotas', tono: 'neutro' };
  const tono = tonoDeCobranza(porcentaje);
  return { valor: formatearPorcentaje(porcentaje), tono: tono === 'neutro' ? 'positivo' : tono };
}

function claveVentas(variacion: number): ValorClave {
  const tono = variacion <= -0.2 ? 'riesgo' : variacion <= -UMBRAL_CAMBIO ? 'atencion' : variacion >= UMBRAL_CAMBIO ? 'positivo' : 'neutro';
  return { valor: formatearVariacion(variacion), tono };
}

export type TemaResumen = 'cobranza' | 'saldo' | 'ventas' | 'sectores';
/** `previo` y `comparables` solo cuentan los comercios con un mes anterior completo: con ellos se calcula la variación. */
export type VentasSector = { sector: Sector; ventas: Centavos; previo: Centavos; comparables: Centavos; variacion: number | null };
export type AccionHoy = { clienteId: string; nombre: string; tipo: 'riesgo' | 'renovar'; texto: string };

export type ResumenCartera = {
  corte: FechaISO;
  mes: Mes;
  /** "diciembre 2026". */
  etiquetaMes: string;
  /** El mes no terminó: se compara el tramo del 1 al corte con el mismo tramo del mes anterior. */
  parcial: boolean;
  titular: string;
  /** Color del titular: neutro por defecto; ámbar si la cobranza es menor a 90%, rojo si es menor a 75% (`tonoDeCobranza`). */
  tono: 'neutro' | 'atencion' | 'riesgo';
  puntos: { tema: TemaResumen; texto: string; clave: ValorClave }[];
  cobranza: { cobrado: Centavos; esperado: Centavos; porcentaje: number | null; porcentajeAnterior: number | null };
  /** Ventas de todos los comercios en el mes y en el mismo tramo del mes anterior. */
  sectores: VentasSector[];
  mejoro: Sector | null;
  empeoro: Sector | null;
  riesgos: string[];
  acciones: AccionHoy[];
  /** 30, 60 y 90 días; vacía si faltan semanas con cuotas para estimar la tasa. */
  proyecciones: ProyeccionCobranza[];
  origen: { tipo: 'demo' | 'claude'; etiqueta: string };
  /** Cortesía que redacta Claude antes y después; no afirman nada (D128). */
  entrada?: string;
  cierre?: string;
};

const plural = (n: number, uno: string, varios: string): string => `${n} ${n === 1 ? uno : varios}`;
const mayuscula = (texto: string): string => `${texto[0]!.toUpperCase()}${texto.slice(1)}`;

function ventasPorSector(informe: InformeCartera, mes: Mes): VentasSector[] {
  const acumulado = new Map<Sector, { ventas: Centavos; previo: Centavos; comparables: Centavos }>();
  for (const c of informe.clientes) {
    const m = c.meses.find((x) => x.mes === mes);
    if (m === undefined) continue;
    const a = acumulado.get(sectorDeRubro(c.rubro)) ?? { ventas: 0, previo: 0, comparables: 0 };
    a.ventas += m.total;
    if (m.previo !== null) {
      a.previo += m.previo.total;
      a.comparables += m.total;
    }
    acumulado.set(sectorDeRubro(c.rubro), a);
  }
  return SECTORES.flatMap((sector) => {
    const a = acumulado.get(sector);
    if (a === undefined) return [];
    return [{ sector, ventas: a.ventas, previo: a.previo, comparables: a.comparables, variacion: a.previo === 0 ? null : (a.comparables - a.previo) / a.previo }];
  });
}

/** El sector con la mejor variación si pasa el umbral, y el de la peor si cae por debajo. */
function mejorYPeor(sectores: readonly VentasSector[]): { mejoro: Sector | null; empeoro: Sector | null } {
  const con = sectores.filter((s): s is VentasSector & { variacion: number } => s.variacion !== null);
  const orden = [...con].sort((a, b) => b.variacion - a.variacion || a.sector.localeCompare(b.sector));
  const mejor = orden[0];
  const peor = orden.at(-1);
  return {
    mejoro: mejor !== undefined && mejor.variacion >= UMBRAL_CAMBIO ? mejor.sector : null,
    empeoro: peor !== undefined && peor.variacion <= -UMBRAL_CAMBIO ? peor.sector : null,
  };
}

/** De la más urgente a la menos (igual que la recomendación de cada comercio). */
const PRIORIDAD: Alerta['tipo'][] = ['pagos_atrasados', 'conciliacion', 'caida_ventas', 'cobertura_baja'];

function textoAccionRiesgo(tipos: ReadonlySet<Alerta['tipo']>, cuotasAtrasadas: number): string {
  const tipo = PRIORIDAD.find((t) => tipos.has(t));
  switch (tipo) {
    case 'pagos_atrasados': return `Contactar para acordar cómo se pone al día (${plural(cuotasAtrasadas, 'cuota atrasada', 'cuotas atrasadas')}).`;
    case 'conciliacion': return 'Revisar con el comercio los depósitos que faltan contra lo vendido.';
    case 'caida_ventas': return 'Hablar con el comercio para entender por qué bajaron las ventas.';
    case 'cobertura_baja': return 'Vigilar la cobertura de la cuota: las ventas alcanzan por poco.';
    default: return 'Dar seguimiento: está en Riesgo.';
  }
}

/** "Acciones de hoy" (D68). La usan el Resumen de la cartera y el agente "Resumen diario del analista": una sola definición. */
export function accionesDeHoy(informe: InformeCartera): AccionHoy[] {
  // La cartera ya viene con el peor primero (D12).
  const riesgo: AccionHoy[] = informe.cartera.filter((f) => f.estado === 'riesgo').slice(0, MAX_ACCIONES_RIESGO).map((f) => ({
    clienteId: f.clienteId, nombre: f.nombre, tipo: 'riesgo',
    texto: textoAccionRiesgo(new Set(f.alertas.filter((a) => a.severidad === 'riesgo').map((a) => a.tipo)), f.cuotasAtrasadas),
  }));
  const renovar: AccionHoy[] = informe.cartera
    .filter((f) => f.candidatoRenovar)
    .sort((a, b) => b.fraccionPagada - a.fraccionPagada || a.nombre.localeCompare(b.nombre, 'es'))
    .map((f) => ({ clienteId: f.clienteId, nombre: f.nombre, tipo: 'renovar', texto: `Llamar para ofrecerle una renovación (${formatearPorcentaje(f.fraccionPagada)} del préstamo pagado).` }));
  return [...riesgo, ...renovar];
}

function riesgos(informe: InformeCartera): string[] {
  const enRiesgo = informe.cartera.filter((f) => f.estado === 'riesgo');
  const lista: string[] = [];
  lista.push(enRiesgo.length === 0 ? 'Ningún comercio está en Riesgo.' : `${plural(enRiesgo.length, 'comercio está', 'comercios están')} en Riesgo de ${informe.cartera.length}.`);
  const atrasados = informe.cartera.filter((f) => f.cuotasAtrasadas > 0);
  if (atrasados.length > 0) lista.push(`${plural(atrasados.reduce((s, f) => s + f.cuotasAtrasadas, 0), 'cuota atrasada', 'cuotas atrasadas')} en ${plural(atrasados.length, 'comercio', 'comercios')}.`);
  const motivos = new Map<Alerta['tipo'], number>();
  for (const f of enRiesgo) for (const tipo of new Set(f.alertas.filter((a) => a.severidad === 'riesgo').map((a) => a.tipo))) motivos.set(tipo, (motivos.get(tipo) ?? 0) + 1);
  if (motivos.size > 0) {
    const ordenados = PRIORIDAD.filter((t) => motivos.has(t)).sort((a, b) => motivos.get(b)! - motivos.get(a)!);
    lista.push(`Motivos en Riesgo: ${ordenados.map((t) => `${etiquetaTipoAlerta(t).toLowerCase()} (${motivos.get(t)})`).join(', ')}.`);
  }
  const porSector = new Map<Sector, number>();
  for (const f of enRiesgo) porSector.set(sectorDeRubro(f.rubro), (porSector.get(sectorDeRubro(f.rubro)) ?? 0) + 1);
  const [sector, cuantos] = [...porSector.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0] ?? [];
  if (sector !== undefined && cuantos !== undefined && cuantos >= 2 && cuantos * 2 >= enRiesgo.length) lista.push(`${etiquetaSector(sector)} concentra ${cuantos} de los ${enRiesgo.length} comercios en Riesgo.`);
  return lista;
}

function titular(r: { nombre: string; parcial: boolean; porcentaje: number | null; anterior: number | null }): { texto: string; tono: ResumenCartera['tono'] } {
  const cuando = r.parcial ? `En lo que va de ${r.nombre}` : mayuscula(r.nombre);
  const tono = tonoDeCobranza(r.porcentaje);
  if (r.porcentaje === null) return { texto: `${cuando} todavía no vence ninguna cuota.`, tono };
  const cobro = `la cartera cobró ${formatearPorcentaje(r.porcentaje)} de lo esperado`;
  if (r.anterior === null) return { texto: `${cuando} ${cobro}.`, tono };
  const contra = `${formatearPorcentaje(r.anterior)} en el mismo tramo del mes anterior`;
  return { texto: `${cuando} ${cobro}, contra ${contra}.`, tono };
}

export function redactarResumenCarteraDemo(informe: InformeCartera): ResumenCartera {
  const { mensual } = informe.cobranza;
  const mes: Mes = informe.fechaCorte.slice(0, 7);
  const meses = informe.clientes.flatMap((c) => c.meses.filter((m) => m.mes === mes));
  const parcial = meses.some((m) => m.parcial);
  const nombre = nombreMes(mes).split(' ')[0]!;
  const dia = Number(informe.fechaCorte.slice(8));
  const t = titular({ nombre, parcial, porcentaje: mensual.porcentajeEsperado, anterior: mensual.porcentajeEsperadoAnterior });

  const sectores = ventasPorSector(informe, mes);
  const { mejoro, empeoro } = mejorYPeor(sectores);
  const ventas = sectores.reduce((s, x) => s + x.ventas, 0);
  const previo = sectores.reduce((s, x) => s + x.previo, 0);
  const comparables = sectores.reduce((s, x) => s + x.comparables, 0);

  const puntos: ResumenCartera['puntos'] = [{
    tema: 'cobranza', clave: claveCobranza(mensual.porcentajeEsperado),
    texto: `Se cobraron ${formatearCentavos(mensual.cobradoMes)} de ${formatearCentavos(mensual.esperadoMes)} en cuotas que vencían del 1 al ${dia} de ${nombre}.${mensual.porcentajeEsperadoAnterior === null ? '' : ` En el mismo tramo del mes anterior se cobró ${formatearPorcentaje(mensual.porcentajeEsperadoAnterior)} de lo esperado.`}`,
  }];
  if (mensual.variacionSaldo !== null) {
    puntos.push({ tema: 'saldo', clave: { valor: formatearVariacion(mensual.variacionSaldo), tono: 'neutro' }, texto: `El saldo por cobrar es ${formatearCentavos(mensual.saldo)}: ${formatearVariacion(mensual.variacionSaldo)} frente al mismo día del mes anterior (${formatearCentavos(mensual.saldoMesAnterior)}).` });
  }
  if (previo > 0) {
    puntos.push({ tema: 'ventas', clave: claveVentas((comparables - previo) / previo), texto: `Las ventas de los comercios suman ${formatearCentavos(ventas)} ${parcial ? `en ${plural(dia, 'día', 'días')}` : 'en el mes'}: ${formatearVariacion((comparables - previo) / previo)} frente a ${parcial ? 'los mismos días del mes anterior' : 'el mes anterior'}.` });
  }
  const cambios = [
    mejoro === null ? null : `Mejoró ${etiquetaSector(mejoro)} (ventas ${formatearVariacion(sectores.find((s) => s.sector === mejoro)!.variacion)})`,
    empeoro === null ? null : `Empeoró ${etiquetaSector(empeoro)} (ventas ${formatearVariacion(sectores.find((s) => s.sector === empeoro)!.variacion)})`,
  ].filter((x): x is string => x !== null);
  const claveSectores: ValorClave = empeoro !== null
    ? { valor: etiquetaSector(empeoro), tono: 'atencion' }
    : mejoro !== null ? { valor: etiquetaSector(mejoro), tono: 'positivo' } : { valor: 'Sin cambios', tono: 'neutro' };
  puntos.push({ tema: 'sectores', clave: claveSectores, texto: cambios.length === 0 ? 'Ningún sector cambió más de 5% en ventas frente al mes anterior.' : `${cambios.join('. ')}.` });

  const clientes: CobranzaCliente[] = informe.clientes.map((c) => ({ cliente: { id: c.clienteId, nombre: c.nombre, rubro: c.rubro, prestamo: c.prestamo }, pagos: c.pagos }));
  return {
    corte: informe.fechaCorte, mes, etiquetaMes: nombreMes(mes), parcial,
    titular: t.texto, tono: t.tono, puntos,
    cobranza: { cobrado: mensual.cobradoMes, esperado: mensual.esperadoMes, porcentaje: mensual.porcentajeEsperado, porcentajeAnterior: mensual.porcentajeEsperadoAnterior },
    sectores, mejoro, empeoro,
    riesgos: riesgos(informe),
    acciones: accionesDeHoy(informe),
    proyecciones: HORIZONTES_CARTERA.flatMap((dias) => proyectarCobranza(clientes, informe.cobranza.semanas, informe.fechaCorte, dias) ?? []),
    origen: { tipo: 'demo', etiqueta: ETIQUETA_DEMO },
  };
}
