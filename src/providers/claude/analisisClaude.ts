// LUGAR RESERVADO para el análisis con la API de Claude (fase 2, D62). Hoy NO se llama a ninguna API ni se lee
// ninguna clave: esta función solo falla con un mensaje claro si alguien activa el modo sin implementarlo.
//
// Cómo se completa (cuando se decida):
// - Corre SIEMPRE en el servidor (lo llama la acción de servidor `analizarMesDelComercio`, nunca el navegador).
//   La clave va en una variable de entorno del servidor (ANTHROPIC_API_KEY) y no se sube a git.
// - Entrada: el `InformeCliente` del comercio y el mes (`ResumenMes`), que ya son datos planos en centavos.
//   Enviar solo lo necesario: sin ids internos ni datos personales que el análisis no use.
// - Salida: el mismo `AnalisisMensual` que arma el demo (titular, 3 a 5 puntos y recomendación), con
//   `origen: { tipo: 'claude', etiqueta: 'Análisis generado con IA' }`. Pedir JSON estructurado y validarlo
//   antes de devolverlo: la UI y el PDF no cambian.
// - Los números los calcula el núcleo; el modelo solo los explica. Un monto que no esté en la entrada es un error.
// - Para activarlo: agregar `case 'claude'` en providers/index.ts apuntando acá y documentar la decisión.

import type { AnalisisProvider } from '../interfaces.ts';

export function analisisClaude(): AnalisisProvider {
  return {
    analizarMes: async () => {
      throw new Error('El análisis con la API de Claude todavía no está implementado (fase 2).');
    },
    // Mismo criterio que arriba: entra el `InformeCartera` (datos planos en centavos) y sale el mismo `ResumenCartera` del demo (D68).
    resumirCartera: async () => {
      throw new Error('El resumen de la cartera con la API de Claude todavía no está implementado (fase 2).');
    },
  };
}
