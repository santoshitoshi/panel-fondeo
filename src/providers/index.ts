// Único punto donde se decide qué implementación usar.
// Para conectar una API real: crear src/providers/<nombre>/ que cumpla las interfaces
// y agregar el caso acá. Nada más en la app debería cambiar.

import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Providers } from './interfaces.ts';
import { providersMock } from './mock/index.ts';
import { almacenEnArchivos } from './almacen.ts';
import { directorioDeDatos } from './directorioDatos.ts';
import { analisisClaude } from './claude/analisisClaude.ts';
import { redaccionClaude } from './claude/redaccionClaude.ts';

// En el proceso y no en el módulo: Next empaqueta por separado las acciones y las rutas, y el panel y el PDF
// tienen que compartir las llamadas en vuelo y los fallos recordados.
const compartido = globalThis as { __providersConClaude?: Providers };

// Los datos siguen siendo los de la demostración; cambian el análisis (D121), la redacción de los mensajes de los agentes (D125) y dónde se guardan los textos (.datos/, fuera de git; en Vercel, la carpeta temporal).
// Cuando exista 'real', ese caso combina las fuentes reales con este mismo análisis.
function providersConClaude(): Providers {
  const directorio = (nombre: string) => join(directorioDeDatos(process.env, process.cwd(), tmpdir()), nombre);
  return {
    ...providersMock,
    analisis: analisisClaude({ almacen: almacenEnArchivos(directorio('analisis')) }),
    redaccion: redaccionClaude({ almacen: almacenEnArchivos(directorio('mensajes')) }),
    aprobados: almacenEnArchivos(directorio('aprobados')),
  };
}

export function crearProviders(modo: string = process.env.PROVIDERS ?? 'mock'): Providers {
  switch (modo) {
    case 'mock':
      return providersMock;
    // case 'real':
    //   return { clientes: crmReal(), ventas: combinarVentas(squareReal(), stripeReal()), banco: bancoReal() };
    case 'claude':
      return (compartido.__providersConClaude ??= providersConClaude());
    default:
      throw new Error(`PROVIDERS desconocido: ${modo}`);
  }
}
