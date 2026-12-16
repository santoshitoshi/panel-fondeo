// Correo del agente "Informe al prestamista" (D87). Solo arma texto: el contenido es el `ResumenCartera` del `AnalisisProvider`
// (el mismo del botón "Resumen de la cartera" de Inicio) y el PDF adjunto es el de `/informe/cartera/resumen/pdf`.
// No calcula ni guarda ningún número: todo sale del resumen que recibe.

import type { ItemBandeja } from './bandeja.ts';
import { tituloAccionesFechado } from './cobranza.ts';
import { formatearCentavos, formatearFechaLarga } from './formato.ts';
import type { ResumenCartera } from './resumenCartera.ts';
import { lineasDePlantilla, textoDeLineas, type TextoMensaje } from './textoAprobado.ts';

const TITULO_RIESGOS = 'Principales riesgos';
const TITULO_PROYECCION = 'Proyección de cobranza';
const ADJUNTO = 'Adjunto: el informe completo en PDF.';

export function textoParaPrestamista(r: ResumenCartera): TextoMensaje {
  const proyecciones = r.proyecciones.map((p) => `- A ${p.dias} días (hasta el ${formatearFechaLarga(p.hasta)}): cobranza estimada ${formatearCentavos(p.cobranza.central)}, entre ${formatearCentavos(p.cobranza.bajo)} y ${formatearCentavos(p.cobranza.alto)}, de ${formatearCentavos(p.esperado)} por cobrar.`);
  const aviso = `${r.origen.etiqueta}. Las proyecciones son estimaciones, no una garantía: no consideran tendencia, estacionalidad ni feriados.`;
  const lineas = [
    `Informe de la cartera con datos al ${formatearFechaLarga(r.corte)}.`,
    '',
    r.titular,
    '',
    ...r.puntos.map((p) => `- ${p.texto}`),
    '',
    TITULO_RIESGOS,
    ...r.riesgos.map((t) => `- ${t}`),
    '',
    tituloAccionesFechado(r.corte),
    ...(r.acciones.length === 0 ? ['- Nada pendiente.'] : r.acciones.map((a) => `- ${a.nombre}: ${a.texto}`)),
    ...(proyecciones.length === 0 ? [] : ['', TITULO_PROYECCION, ...proyecciones]),
    '',
    aviso,
    ADJUNTO,
  ];
  const marcadas = lineasDePlantilla(lineas.join('\n'), [TITULO_RIESGOS, TITULO_PROYECCION, aviso, ADJUNTO]);
  // La entrada de Claude va tras la primera línea; el cierre, antes de la nota final.
  if (r.cierre !== undefined) marcadas.splice(-3, 0, { texto: '', origen: 'fijo' }, { texto: r.cierre, origen: 'ia' });
  if (r.entrada !== undefined) marcadas.splice(2, 0, { texto: r.entrada, origen: 'ia' }, { texto: '', origen: 'fijo' });
  return textoDeLineas(`Informe de la cartera · ${r.etiquetaMes}`, marcadas);
}

/** La fila de la bandeja para el informe al prestamista (no es para un comercio). */
export function itemPrestamista(r: ResumenCartera): ItemBandeja {
  return {
    id: `informe_prestamista:${r.corte}`, agente: 'informe_prestamista', clienteId: null, fecha: r.corte, canal: 'email',
    partes: ['informe_prestamista'], mes: null, titulo: 'Prestamista', resumen: `Informe de la cartera · ${r.etiquetaMes}`, estado: 'pendiente',
  };
}
