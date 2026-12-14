# Panel de Fondeo — instrucciones para Claude Code

Demo funcional de un panel de salud financiera y conciliación para una empresa de fondeo de pequeños negocios.
Especificación completa: `docs/PLAN.md`. Leerla antes de cualquier cambio.

## Arquitectura
- `src/domain/types.ts` — modelo de dominio. Dinero en centavos enteros, fechas 'YYYY-MM-DD'.
- `src/providers/interfaces.ts` — contratos de las fuentes externas (clientes, ventas, banco).
- `src/providers/mock/` — datos simulados determinísticos con escenarios a propósito (ver PLAN).
- `src/providers/index.ts` — único lugar que elige mock o real.
- `src/core/` — lógica de negocio pura: métricas, alertas, conciliación, préstamo, renovación, proyección, rubros, formato es-PR e informe.
- `src/ui/datos/cargarCartera.ts` — único lugar de la UI que llama a `crearProviders()`. Corre en el servidor (D24).
- `src/app/` — Next.js App Router. Páginas como componentes de servidor; formato solo vía `core/formato.ts`.
- La lógica de negocio va en módulos puros (sin I/O) y se prueba con tests.

## Reglas
- Test primero: escribir el test que falla, después el código.
- La UI y la lógica NUNCA importan `providers/mock` directamente.
- No usar `any`. No usar float para dinero.
- No inventar APIs reales ni agregar claves. Las integraciones reales son fase 2.
- Commits chicos, uno por unidad verificable.

## Comandos
- Tests: `npm test`  (Node >= 22.6)
- App: `npm run dev` (desarrollo), `npm run build` y `npm start`. Next.js + React (D24, D26).
- Tipos: `npm run typecheck`  (`typescript` y `@types/node` solo dev, D16; UI con `next`, `react`, `react-dom`, D26)
- Decisiones: `docs/DECISIONES.md`. Registrar ahí cada decisión nueva.
