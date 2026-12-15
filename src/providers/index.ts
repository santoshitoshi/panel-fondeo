// Único punto donde se decide qué implementación usar.
// Para conectar una API real: crear src/providers/<nombre>/ que cumpla las interfaces
// y agregar el caso acá. Nada más en la app debería cambiar.

import type { Providers } from './interfaces.ts';
import { providersMock } from './mock/index.ts';

export function crearProviders(modo: string = process.env.PROVIDERS ?? 'mock'): Providers {
  switch (modo) {
    case 'mock':
      return providersMock;
    // case 'real':
    //   return { clientes: crmReal(), ventas: combinarVentas(squareReal(), stripeReal()), banco: bancoReal() };
    // case 'claude': // análisis con IA (fase 2): usar analisisClaude() de ./claude/analisisClaude.ts como `analisis`
    default:
      throw new Error(`PROVIDERS desconocido: ${modo}`);
  }
}
