// Análisis mensual en lenguaje claro, armado con reglas a partir del `InformeCliente` (D62). No usa IA: es la
// implementación de DEMOSTRACIÓN del `AnalisisProvider`, y así se lo rotula en pantalla y en el PDF. Función
// pura y determinística. Una implementación con la API de Claude (del lado del servidor) devuelve el mismo
// `AnalisisMensual`, así que la UI y el PDF no cambian.

import type { Alerta, Estado } from './alertas.ts';
import type { Mes, ResumenMes } from './analisis.ts';
import { etiquetaTipoAlerta, formatearCentavos, formatearPorcentaje, formatearVariacion, nombreMes } from './formato.ts';
import type { InformeCliente } from './informe.ts';

export const ETIQUETA_DEMO = 'Análisis de demostración';

/** Dato corto de un punto, para mostrarlo grande ("+1%", "Al día") con su color semántico. El texto del punto sigue siendo la explicación. */
export type ValorClave = { valor: string; tono: 'positivo' | 'neutro' | 'atencion' | 'riesgo' };

export type TemaPunto = 'ventas' | 'canal' | 'producto' | 'pagos' | 'alertas';
export type AnalisisMensual = {
  mes: Mes;
  /** "noviembre 2026". */
  etiquetaMes: string;
  parcial: boolean;
  titular: string;
  tono: 'positivo' | 'neutro' | 'negativo';
  /** De 3 a 5 puntos. */
  puntos: { tema: TemaPunto; texto: string; clave: ValorClave }[];
  recomendacion: { texto: string; estado: Estado };
  /** Cortesía que redacta Claude antes y después; no afirman nada (D128). En la demostración no existen. */
  entrada?: string;
  cierre?: string;
  /** Quién redactó: "demo" (reglas) o "claude" (D121). La UI lo muestra siempre. */
  origen: { tipo: 'demo' | 'claude'; etiqueta: string };
};

/** Cambio menor a este umbral se dice "parecido": no vale la pena celebrar ni alarmar por un 3%. */
const UMBRAL_CAMBIO = 0.05;

const nombreSolo = (mes: Mes): string => nombreMes(mes).split(' ')[0]!;
const plural = (n: number, uno: string, varios: string): string => `${n} ${n === 1 ? uno : varios}`;

function titularDe(m: ResumenMes): { texto: string; tono: AnalisisMensual['tono'] } {
  const mesTexto = nombreSolo(m.mes);
  const cuando = m.parcial ? `En lo que va de ${mesTexto}` : `${mesTexto[0]!.toUpperCase()}${mesTexto.slice(1)}`;
  if (m.variacion === null) {
    return {
      texto: m.parcial
        ? `${cuando} (${m.dias} días) vendió ${formatearCentavos(m.total)}.`
        : `${cuando} fue el primer mes con datos completos: vendió ${formatearCentavos(m.total)}.`,
      tono: 'neutro',
    };
  }
  const pct = formatearPorcentaje(m.variacion);
  if (m.variacion >= UMBRAL_CAMBIO) return { texto: `${cuando} ${m.parcial ? 'va bien' : 'fue un buen mes'}: las ventas subieron ${pct}.`, tono: 'positivo' };
  if (m.variacion <= -UMBRAL_CAMBIO) return { texto: `${cuando} ${m.parcial ? 'viene flojo' : 'fue un mes flojo'}: las ventas bajaron ${pct}.`, tono: 'negativo' };
  return { texto: `${cuando} ${m.parcial ? 'viene' : 'fue'} parecido al mes anterior: las ventas casi no cambiaron.`, tono: 'neutro' };
}

function puntoVentas(m: ResumenMes): string {
  const tramo = m.parcial ? ` en ${plural(m.dias, 'día', 'días')}` : '';
  if (m.total === 0) return `No registró ventas${tramo.length > 0 ? tramo : ' en el mes'}.`;
  if (m.previo === null) return `Vendió ${formatearCentavos(m.total)}${tramo}. No hay un mes anterior completo con qué comparar.`;
  const base = `${m.parcial ? `los mismos ${m.previo.dias} días de ` : ''}${nombreSolo(m.previo.mes)}`;
  const cambio = m.variacion === null ? '' : ` (${m.variacion > 0 ? '+' : ''}${Math.round(m.variacion * 100)}%)`;
  return `Vendió ${formatearCentavos(m.total)}${tramo}, contra ${formatearCentavos(m.previo.total)} en ${base}${cambio}.`;
}

/** Bajar 20% o más es de riesgo; bajar 5% o más, de atención; subir 5% o más, positivo. */
function claveVentas(m: ResumenMes): ValorClave {
  if (m.total === 0) return { valor: 'Sin ventas', tono: 'atencion' };
  if (m.previo === null || m.variacion === null) return { valor: formatearCentavos(m.total).replace(/\.\d\d$/, ''), tono: 'neutro' };
  const valor = formatearVariacion(m.variacion);
  if (m.variacion <= -0.2) return { valor, tono: 'riesgo' };
  if (m.variacion <= -UMBRAL_CAMBIO) return { valor, tono: 'atencion' };
  return { valor, tono: m.variacion >= UMBRAL_CAMBIO ? 'positivo' : 'neutro' };
}

function clavePagos(m: ResumenMes): ValorClave {
  if (m.saldadoAlCierre) return { valor: 'Saldado', tono: 'positivo' };
  if (m.cuotasAtrasadasAlCierre === 0) return { valor: 'Al día', tono: 'positivo' };
  return { valor: `${m.cuotasAtrasadasAlCierre} ${m.cuotasAtrasadasAlCierre === 1 ? 'atrasada' : 'atrasadas'}`, tono: 'riesgo' };
}

function claveAlertas(m: ResumenMes): ValorClave {
  if (m.alertas === null) return { valor: 'Sin historia', tono: 'neutro' };
  if (m.alertas.length === 0) return { valor: 'Sin alertas', tono: 'positivo' };
  return { valor: plural(m.alertas.length, 'alerta', 'alertas'), tono: m.alertas.some((a) => a.severidad === 'riesgo') ? 'riesgo' : 'atencion' };
}

const MEDIO: Record<keyof ResumenMes['montosMedios'], string> = { efectivo: 'efectivo', tarjeta: 'tarjeta', online: 'pago en línea', cripto: 'cripto (USDC/USDT)' };

function puntoCanal(m: ResumenMes): string | null {
  if (m.total === 0) return null;
  const [medio, monto] = (Object.entries(m.montosMedios) as [keyof typeof MEDIO, number][]).sort((a, b) => b[1] - a[1])[0]!;
  const cripto = m.montosMedios.cripto > 0 ? ` Cobró ${formatearCentavos(m.montosMedios.cripto)} en cripto (USDC/USDT, simulado), ${formatearPorcentaje(m.montosMedios.cripto / m.total)} de las ventas; eso no se espera en el banco, se concilia contra su billetera.` : '';
  return `La caja aportó ${formatearPorcentaje(m.caja / m.total)} de las ventas y la web ${formatearPorcentaje(m.web / m.total)}. El medio de pago principal fue ${MEDIO[medio]} (${formatearPorcentaje(monto / m.total)}).${cripto}`;
}

function puntoProducto(m: ResumenMes): string | null {
  if (m.productoTop === null) return null;
  return `Lo más vendido fue ${m.productoTop.producto}: ${formatearCentavos(m.productoTop.monto)}, ${formatearPorcentaje(m.productoTop.participacion)} de las ventas del mes.`;
}

function puntoPagos(m: ResumenMes): string {
  const pagos = m.pagos.cantidad === 0 ? 'No pagó cuotas en el mes' : `Pagó ${plural(m.pagos.cantidad, 'cuota', 'cuotas')} por ${formatearCentavos(m.pagos.monto)}`;
  const atrasadas = plural(m.cuotasAtrasadasAlCierre, 'cuota atrasada', 'cuotas atrasadas');
  // Un mes en curso no "cerró": se habla de cómo va hoy.
  if (m.saldadoAlCierre) return `${pagos}. El préstamo ${m.parcial ? 'ya está saldado' : 'quedó saldado'}.`;
  if (m.cuotasAtrasadasAlCierre === 0) return `${pagos} y ${m.parcial ? 'va al día' : 'cerró el mes al día'}.`;
  return `${pagos} y ${m.parcial ? `tiene ${atrasadas}` : `cerró el mes con ${atrasadas}`}.`;
}

function puntoAlertas(m: ResumenMes): string {
  if (m.alertas === null) return 'Todavía no hay historia suficiente para evaluar las alertas de este mes.';
  if (m.alertas.length === 0) return `Sin alertas ${m.parcial ? 'hasta hoy' : 'al cerrar el mes'}.`;
  const nombres = m.alertas.map((a) => etiquetaTipoAlerta(a.tipo).toLowerCase());
  return `Alertas ${m.parcial ? 'hasta hoy' : 'al cerrar el mes'}: ${nombres.join(', ')}.`;
}

/** De la más urgente a la menos. */
const PRIORIDAD: Alerta['tipo'][] = ['pagos_atrasados', 'conciliacion', 'caida_ventas', 'cobertura_baja'];

const RECOMENDACION: Record<Alerta['tipo'], string> = {
  pagos_atrasados: 'Conviene contactar al comercio esta semana para acordar cómo se pone al día con los pagos.',
  conciliacion: 'Conviene revisar con el comercio los depósitos que faltan contra lo vendido, antes de la próxima cuota.',
  caida_ventas: 'Conviene hablar con el comercio para entender por qué bajaron las ventas y dar seguimiento semanal a la cobertura de la cuota.',
  cobertura_baja: 'Conviene vigilar la cobertura de la cuota: las ventas alcanzan por poco para cubrirla.',
};

function recomendacionDe(m: ResumenMes): AnalisisMensual['recomendacion'] {
  const estado = m.estado ?? 'ok';
  const tipos = new Set((m.alertas ?? []).map((a) => a.tipo));
  const urgente = PRIORIDAD.find((t) => tipos.has(t));
  if (urgente !== undefined) return { texto: RECOMENDACION[urgente], estado };
  if (m.saldadoAlCierre) return { texto: 'Con el préstamo saldado, conviene ofrecerle una renovación si sus ventas se mantienen.', estado: 'ok' };
  if (m.cuotasAtrasadasAlCierre > 0) return { texto: RECOMENDACION.pagos_atrasados, estado: 'atencion' };
  if (m.variacion !== null && m.variacion <= -UMBRAL_CAMBIO) return { texto: 'Aunque no hay alertas, las ventas bajaron: conviene revisar de nuevo el mes que viene.', estado: 'atencion' };
  return { texto: 'No hay nada urgente: basta con el seguimiento habitual.', estado: 'ok' };
}

export function redactarAnalisisDemo(informe: InformeCliente, mes: Mes): AnalisisMensual {
  const m = informe.meses.find((x) => x.mes === mes);
  if (m === undefined) throw new RangeError(`no hay datos completos de ${mes} para ${informe.clienteId}`);
  const { texto, tono } = titularDe(m);
  const puntos: AnalisisMensual['puntos'] = [{ tema: 'ventas', texto: puntoVentas(m), clave: claveVentas(m) }];
  const canal = puntoCanal(m);
  if (canal !== null) puntos.push({ tema: 'canal', texto: canal, clave: { valor: m.caja >= m.web ? `${formatearPorcentaje(m.caja / m.total)} caja` : `${formatearPorcentaje(m.web / m.total)} web`, tono: 'neutro' } });
  const producto = puntoProducto(m);
  if (producto !== null) puntos.push({ tema: 'producto', texto: producto, clave: { valor: `${m.productoTop!.producto} · ${formatearPorcentaje(m.productoTop!.participacion)}`, tono: 'neutro' } });
  puntos.push({ tema: 'pagos', texto: puntoPagos(m), clave: clavePagos(m) }, { tema: 'alertas', texto: puntoAlertas(m), clave: claveAlertas(m) });
  return {
    mes, etiquetaMes: nombreMes(mes), parcial: m.parcial, titular: texto, tono, puntos,
    recomendacion: recomendacionDe(m),
    origen: { tipo: 'demo', etiqueta: ETIQUETA_DEMO },
  };
}
