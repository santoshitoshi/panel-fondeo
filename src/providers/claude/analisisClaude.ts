// Análisis con textos de la API de Claude (D121, D128). Corre SOLO en el servidor: la clave sale de ANTHROPIC_API_KEY y nunca va al
// navegador.
//
// Todo lo que afirma algo (titular, puntos y recomendación) es el análisis de demostración, armado por core. A Claude no se le manda
// ningún dato: solo escribe una entrada y un cierre de cortesía. Sin clave, o ante cualquier fallo, sale el análisis de demostración.
// La llamada, la revisión y el guardado están en `pedirRedaccion.ts`.

import { redactarAnalisisDemo, type AnalisisMensual } from '../../core/analisisDemo.ts';
import { redactarResumenCarteraDemo, type ResumenCartera } from '../../core/resumenCartera.ts';
import { CAMPOS_DE_ANALISIS } from '../../core/redaccion.ts';
import { REGLAS_DE_HUECOS } from '../../core/redaccionMensajes.ts';
import type { AnalisisProvider } from '../interfaces.ts';
import { redactorClaude, type OpcionesClaude } from './pedirRedaccion.ts';

export { MODELO, type MotivoDeRespaldo, type OpcionesClaude } from './pedirRedaccion.ts';

const ORIGEN = { tipo: 'claude', etiqueta: 'Entrada y cierre redactados con IA' } as const;

const instrucciones = (sobreQue: string): string => [
  'Recibes un JSON con "campos". Devuelve un JSON con un texto para cada campo.',
  `"entrada" abre ${sobreQue} y "cierre" lo termina.`,
  ...REGLAS_DE_HUECOS,
].join('\n');

export function analisisClaude(opciones: OpcionesClaude): AnalisisProvider {
  const pedir = redactorClaude(opciones, 'analisis');
  const redactar = (sobre: string, sobreQue: string) => pedir({ sobre, campos: CAMPOS_DE_ANALISIS, instrucciones: instrucciones(sobreQue) });

  return {
    analizarMes: async (informe, mes): Promise<AnalisisMensual> => {
      const demo = redactarAnalisisDemo(informe, mes);
      const h = await redactar(`${informe.clienteId}:${mes}`, 'el informe mensual de un pequeño negocio');
      return h === null ? demo : { ...demo, ...h, origen: ORIGEN };
    },
    resumirCartera: async (informe): Promise<ResumenCartera> => {
      const demo = redactarResumenCarteraDemo(informe);
      const h = await redactar(`cartera:${demo.mes}`, 'el resumen interno de una cartera de préstamos');
      return h === null ? demo : { ...demo, ...h, origen: ORIGEN };
    },
  };
}
