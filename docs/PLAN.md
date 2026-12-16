> Documento inicial del proyecto; el estado actual está en README.md y DECISIONES.md

# Panel de Fondeo — Especificación de la demo

## Problema
Una empresa de fondeo presta dinero a pequeños negocios (lavaderos, salones, restaurantes, ganadería).
Para decidir y dar seguimiento necesita saber, sin pedirle planillas a cada cliente:
1. ¿Cómo le va al negocio? (ventas de caja + ventas web)
2. ¿Puede pagar la cuota semanal?
3. ¿Los números que reporta coinciden con lo que entra al banco?
4. Un informe presentable para quien pone el dinero.

## Usuarios
- **Analista de fondeo** (usuario principal): mira la cartera, ve alertas, abre un cliente, genera el informe.
- **Prestamista / inversor**: recibe el informe (PDF o link), no usa la app.

## Alcance de la demo (v1)
Todo funciona con los datos simulados de `src/providers/mock`. Ninguna pantalla sabe si los datos son reales o simulados.

### 1. Cartera (pantalla inicial)
- Tabla con todos los clientes: nombre, rubro, ventas últimos 30 días, variación vs 30 días previos,
  cobertura de cuota, estado (OK / Atención / Riesgo).
- Ordenada por riesgo primero.

### 2. Detalle de cliente
- Gráfico de ventas diarias (90 días), separado por canal (caja / web).
- Métricas: ventas 7/30/90 días, ticket promedio, mezcla de medios de pago, mejor y peor día de la semana.
- **Cobertura de cuota** = ventas semanales promedio (últimas 4 semanas) / cuota semanal.
- Lista de alertas activas del cliente.

### 3. Alertas (motor de reglas)
- **Caída de ventas**: últimos 14 días < 75% del promedio de 14 días del período anterior (56 días).
- **Cobertura baja**: cobertura de cuota < 3x → Atención; < 1.5x → Riesgo.
- **Diferencia en conciliación**: ver punto 4, diferencia > 5% → Riesgo.
- Cada alerta explica su número ("bajó 38%: $4.120 vs $6.650").

### 4. Conciliación ventas vs. banco
Reglas (las mismas que simulan los mocks):
- tarjeta/online: se liquidan al día siguiente, netas de 3% de comisión.
- efectivo: se deposita cada lunes todo lo vendido de lunes a domingo de la semana anterior.
- Resultado por semana: esperado, depositado, diferencia ($ y %). Se marcan semanas con diferencia > 5%.

### 5. Informe para el prestamista
- Una página por cliente (o de toda la cartera): resumen, métricas, gráfico, alertas, conciliación.
- Exportable a PDF.

## Escenarios que la demo DEBE detectar (vienen en los mocks)
| Cliente | Escenario | Resultado esperado |
|---|---|---|
| c-salon | Ventas caen ~40% en los últimos 14 días | Alerta de caída de ventas |
| c-restaurante | Deposita ~75% del efectivo en las últimas 3 semanas | Alerta de conciliación |
| c-lavadero | Sano | Sin alertas |
| c-ganaderia | Sano | Sin alertas |

El mock tiene además 12 comercios con casos a propósito (cobertura baja, cuotas atrasadas, préstamo saldado, candidato a renovar). Ver D28 en `docs/DECISIONES.md`.

## Reglas técnicas (no negociables)
- Dinero en **centavos enteros**. Formatear solo al mostrar.
- La app depende solo de `src/providers/interfaces.ts`. Nada importa `mock/` salvo `providers/index.ts`.
- Lógica de negocio (métricas, alertas, conciliación) en funciones puras, sin I/O, con tests.
- TypeScript estricto. Sin `any`.
- Sin claves ni datos reales en el repo (`.env` está en `.gitignore`).

## Fuera de alcance (v1)
Login y permisos, conexión real a APIs, base de datos persistente, multi-moneda.

## Conectar APIs reales (fase 2, después de la demo)
1. Crear `src/providers/<api>/` que implemente la interfaz correspondiente
   (ej. `VentasProvider` con Square/Clover para caja + Stripe/Shopify para web).
2. Agregar el caso en `crearProviders()` y las variables en `.env`.
3. Correr los mismos tests de contrato contra la implementación real.
