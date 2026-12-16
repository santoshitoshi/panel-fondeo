// Correo del agente "Informe al prestamista" (D87). Solo arma texto: el contenido es el `ResumenCartera` del `AnalisisProvider`
// (el mismo del botón "Resumen de la cartera" de Inicio) y el PDF adjunto es el de `/informe/cartera/resumen/pdf`.
// No calcula ni guarda ningún número: todo sale del resumen que recibe.

import type { ItemBandeja } from './bandeja.ts';
import { tituloAccionesFechado } from './cobranza.ts';
import { formatearCentavos, formatearFechaLarga } from './formato.ts';
import type { ResumenCartera } from './resumenCartera.ts';

export function textoParaPrestamista(r: ResumenCartera): { asunto: string; cuerpo: string } {
  const proyecciones = r.proyecciones.map((p) => `- A ${p.dias} días (hasta el ${formatearFechaLarga(p.hasta)}): cobranza estimada ${formatearCentavos(p.cobranza.central)}, entre ${formatearCentavos(p.cobranza.bajo)} y ${formatearCentavos(p.cobranza.alto)}, de ${formatearCentavos(p.esperado)} por cobrar.`);
  const lineas = [
    `Informe de la cartera con datos al ${formatearFechaLarga(r.corte)}.`,
    '',
    r.titular,
    '',
    ...r.puntos.map((p) => `- ${p.texto}`),
    '',
    'Principales riesgos',
    ...r.riesgos.map((t) => `- ${t}`),
    '',
    tituloAccionesFechado(r.corte),
    ...(r.acciones.length === 0 ? ['- Nada pendiente.'] : r.acciones.map((a) => `- ${a.nombre}: ${a.texto}`)),
    ...(proyecciones.length === 0 ? [] : ['', 'Proyección de cobranza', ...proyecciones]),
    '',
    `${r.origen.etiqueta}. Las proyecciones son estimaciones, no una garantía: no consideran tendencia, estacionalidad ni feriados.`,
    'Adjunto: el informe completo en PDF.',
  ];
  return { asunto: `Informe de la cartera · ${r.etiquetaMes}`, cuerpo: lineas.join('\n') };
}

/** La fila de la bandeja para el informe al prestamista (no es para un comercio). */
export function itemPrestamista(r: ResumenCartera): ItemBandeja {
  return {
    id: `informe_prestamista:${r.corte}`, agente: 'informe_prestamista', clienteId: null, fecha: r.corte, canal: 'email',
    partes: ['informe_prestamista'], mes: null, titulo: 'Prestamista', resumen: `Informe de la cartera · ${r.etiquetaMes}`, estado: 'pendiente',
  };
}
