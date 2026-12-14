# Decisiones

Registro de decisiones del proyecto. Una fila por decisión: qué, por qué, evidencia, estado.

Estados: **tomada** (sale de CLAUDE.md o PLAN.md, o es mecánica), **propuesta** (hay una recomendación, falta el OK de Santiago), **abierta** (hay que decidir).

Línea base (2026-12-14): `npm test` da 4 tests en verde (medido, Node 26.15). Cero dependencias. Sin código de negocio todavía, solo contratos y mocks.

## Decisiones

| ID | Decisión | Por qué | Evidencia | Estado |
|---|---|---|---|---|
| D1 | Esta etapa es solo plan. No se escribe código. | Pedido explícito. | Mensaje de la etapa 1. | tomada |
| D2 | La lógica de negocio recibe la **fecha de corte** por parámetro. Nunca usa `Date.now()`. | Los mocks terminan en `2026-12-13` fijo. Con la fecha real las ventanas de 7/30/90 días se corren y los tests dejan de ser determinísticos. | `FECHA_FIN` está escrita a mano en `mock/datos.ts`. Hoy es 2026-12-14, ya hay un día de desfase. | tomada |
| D3 | La app obtiene la fecha de corte desde `Providers` (`fechaCorte(): FechaISO`). El mock devuelve `FECHA_FIN`. El real devolverá "ayer". | Es la única forma de que UI y tests no importen `mock/` para saber dónde terminan los datos. Cambia un contrato. | Hoy el contrato no expone la fecha. Los tests del mock la importan de `datos.ts`. | tomada (OK de Santiago, 2026-12-14) |
| D4 | Los helpers de fechas (`sumarDias`, `diaSemana`, inicio de semana) se mueven de `mock/datos.ts` a `src/domain/fechas.ts`. | `core/` los necesita y no puede importar de `mock/`. Se hace antes de construir sobre ellos. | `sumarDias` vive hoy en `mock/datos.ts`. | tomada |
| D5 | Los tests de `core/` obtienen datos con `crearProviders('mock')`, no importando `providers/mock`. | CLAUDE.md prohíbe que la lógica importe el mock. `docs/ARRANQUE.md` dice "usando los providers mock", que se cumple por esta vía. | CLAUDE.md, sección Reglas. | tomada |
| D6 | La conciliación compara solo **períodos cerrados**. Lo que todavía no venció se informa aparte como "pendiente", nunca como diferencia. | Si no, el corte genera falsas diferencias en el último lunes y el último día de tarjetas. | Medido: efectivo del 12-07 al 12-13 sin depositar = 185.943 centavos (lavadero, vence el 12-14). Tarjetas del último día sin liquidar = 61.246 centavos. | tomada |
| D7 | El primer depósito de efectivo (2026-08-17) cubre un solo día, porque los datos empiezan un domingo. La conciliación ignora semanas incompletas al inicio de los datos. | Sin esto, la primera semana aparece como diferencia enorme. | Medido: inicio `2026-08-16` (domingo), primer depósito lavadero 45.529 centavos. | tomada |
| D8 | Diferencia = (esperado − depositado) / esperado. Se alerta por faltante mayor a 5%. Se evalúan las últimas 4 semanas cerradas. | PLAN dice "diferencia > 5%" sin dirección ni ventana. Un faltante es el caso de riesgo. 4 semanas cubren las 3 del escenario. | Restaurante: depositado/esperado de efectivo = 0,75 en los lunes 11-23, 11-30 y 12-07. Sobre el total ronda 10%. | tomada (OK de Santiago, 2026-12-14) |
| D9 | La diferencia se calcula por origen (efectivo, tarjetas) y en total. Se marca faltante > 5% en el **total** (PLAN) y también en **cada origen** por separado. La explicación dice qué origen falló. | Respeta PLAN y atrapa faltantes que el total diluye. | Un faltante de 25% del efectivo en Finca Los Robles (20% de efectivo) daría ~5% total, en el borde. Por origen se detecta. | tomada (OK de Santiago, 2026-12-14) |
| D10 | El esperado de tarjetas se calcula con una sola redondeada por semana. Los tests de clientes sanos usan tolerancia (≤ 0,5%), no igualdad exacta. | El mock redondea por día. Un banco real redondea distinto. Atar el test al redondeo del mock lo haría frágil. | Inferido, no medido. | tomada |
| D11 | La severidad de **caída de ventas** es Riesgo. | PLAN no la define. `docs/ARRANQUE.md` (etapa 4) espera que c-salon aparezca en riesgo. Con una regla Atención/Riesgo partida en 50%, c-salon quedaría en Atención. | Medido: c-salon vende 0,58 del promedio previo, lavadero 1,02, restaurante 0,96, ganadería 1,03. | tomada (OK de Santiago, 2026-12-14) |
| D12 | **Estado del cliente** = la peor severidad entre sus alertas activas. Sin alertas = OK. La cartera ordena Riesgo, Atención, OK, y dentro de cada grupo por cobertura ascendente. | PLAN pide "ordenada por riesgo primero" sin criterio de desempate. | PLAN sección 1. | tomada (OK de Santiago, 2026-12-14) |
| D13 | **Cobertura baja** no se dispara con los mocks. Se prueba con casos armados a mano. No se tocan los mocks. | Los cuatro clientes están muy por encima de 3x. Agregar un cliente cambia la tabla de escenarios de PLAN. | Medido, cobertura de las últimas 4 semanas: lavadero 10,7x, salón 9,2x, restaurante 12,0x, ganadería 4,7x. | tomada |
| D14 | Las alertas llevan evidencia **estructurada** (números en centavos). El texto ("bajó 38%: $4.120 vs $6.650") se arma en un módulo de formato aparte, puro y con tests. | Dinero en centavos y formato solo al mostrar (CLAUDE.md). El mismo dato sirve a la UI y al informe. | CLAUDE.md. PLAN sección 3. | tomada |
| D15 | Faltan dos módulos que `docs/ARRANQUE.md` no lista: `core/cartera.ts` (fila de cartera, estado, orden) y `core/formato.ts` (centavos a texto, explicación de alertas). | PLAN exige la pantalla de Cartera y las explicaciones numéricas. Sin ellos la UI tendría lógica de negocio. | PLAN secciones 1 y 3. | tomada |
| D16 | `node --experimental-strip-types` **no chequea tipos**. TypeScript estricto es no negociable en PLAN y hoy nada lo hace cumplir. Propongo `typescript` y `@types/node` como devDependencies y un script `typecheck`. | `providers/index.ts` usa `process`, que sin `@types/node` no tipa. CLAUDE.md dice "sin dependencias por ahora". | `package.json` no tiene dependencias. No corrí `tsc`. | tomada (OK de Santiago, 2026-12-14). Desvío de CLAUDE.md, que se actualiza. |
| D17 | El stack de UI se decide después de terminar `core/`, no antes. | No bloquea nada del núcleo. Es la decisión más cara de revertir y conviene tomarla con el modelo de datos ya probado. | ARRANQUE sugiere Next.js + Tailwind. CLAUDE.md pide cero dependencias por ahora. | tomada |
| D18 | Un commit por unidad, solo cuando su verificación está en verde. | CLAUDE.md. | Principio sequence-verifiable-units. | tomada |
| D19 | Las métricas de U3-U5 son funciones puras sobre las ventas de un cliente, con la fecha de corte por parámetro. Ventanas: 7/30/90 y variación 30 vs 30 previos (PLAN); ticket, mezcla de medios y mejor/peor día aceptan `dias` y el detalle usa 90 (la misma ventana del gráfico); cobertura usa 28 días / 4. Mejor/peor día promedia por aparición del día en la ventana, contando días sin ventas; el empate lo gana el primero de lunes a domingo. Sin datos: `null` (0 en cobertura); cuota <= 0 lanza RangeError. | PLAN no fija la ventana de ticket, mezcla ni mejor/peor día. 90 días da ~13 apariciones por día de semana, suficiente para promediar. | Mock, 90 días: mejor/peor día coinciden con el perfil semanal de cada cliente. Cobertura: 10,7 / 9,2 / 12,0 / 4,7, igual a D13. | tomada (mecánica, revisable) |
| D20 | Conciliación (U6): una semana lunes-domingo está cerrada cuando ya pasó el lunes que deposita su efectivo (`lunes + 7 <= corte`). Efectivo esperado = efectivo vendido en la semana, depositado el lunes siguiente. Tarjetas esperado = neto de 3% sobre tarjeta+online de la semana (una redondeada), depositado = liquidaciones de martes a lunes siguiente. Pendiente = efectivo de la semana que incluye el corte + neto de tarjetas vendidas el día del corte. Las funciones reciben `rango` (`desde` = primer día con datos, `hasta` = corte) y descartan semanas con lunes anterior a `desde` (D7). | El PLAN no dice a qué semana pertenece la liquidación del domingo. Asignarla a la semana de la venta mantiene un esperado y un depositado por semana comparables. | Mock: restaurante marcado en 11-16, 11-23 y 11-30 (faltante de efectivo 25%); resto en 0; pendiente de efectivo de lavadero = 185.943, igual que D6. | tomada (mecánica) |
| D21 | Alertas (U7): una alerta de conciliación por cliente que agrupa las semanas marcadas de las últimas 4 cerradas (D8, D9). Caída de ventas no se evalúa si los datos no cubren los 70 días (14 + 56) o si el período previo no tiene ventas. Bordes estrictos: caída solo si < 75%; cobertura Atención si < 3x y Riesgo si < 1,5x (3x y 1,5x exactos no caen en la categoría de abajo de cada uno). Orden: caída, cobertura, conciliación. | Una alerta por semana inundaría la lista. Con menos historia la comparación falsea. | Mock: salón solo caída (Riesgo, variación entre -30% y -50%); restaurante solo conciliación; lavadero y ganadería sin alertas. Mutación del umbral 75 a 50: fallan 2 tests. | tomada (mecánica, revisable) |

## Orden de trabajo

Cada unidad termina en una comprobación concreta. No se avanza si la anterior no está en verde. Test primero en todas.

| # | Unidad | Comprobación |
|---|---|---|
| U0 | Decidir D3, D8, D9, D11, D12 y D16. Aplicar D16 (typescript, @types/node, script `typecheck`). | Hecho. `npm run typecheck` corre. |
| U1 | `domain/fechas.ts` con helpers movidos de `mock/datos.ts`. Se agrega inicio de semana. | `npm test`: los 4 tests actuales siguen en verde más los nuevos de fechas. |
| U2 ✔ | `fechaCorte` en `Providers` y en el mock (si se aprueba D3). | Test: `crearProviders('mock').fechaCorte()` es `2026-12-13`. |
| U3 ✔ | `core/metricas.ts`, parte 1: ventas por período (7/30/90), variación contra los 30 días previos, serie diaria por canal. | Casos armados a mano. Después el mock: caída de c-salon visible. |
| U4 ✔ | `core/metricas.ts`, parte 2: ticket promedio, mezcla de medios, mejor y peor día. | Casos armados a mano con números que se calculan a ojo. |
| U5 ✔ | `core/metricas.ts`, parte 3: cobertura de cuota. | A mano: 3x y 1,5x en el límite. Mock: 10,7x / 9,2x / 12,0x / 4,7x. |
| U6 ✔ | `core/conciliacion.ts`: semanas cerradas, esperado, depositado, diferencia, pendientes. | Mock: restaurante marcado en 3 semanas, resto en 0. Pendientes y primera semana ignoradas (D6, D7). |
| U7 ✔ | `core/alertas.ts`: caída, cobertura, conciliación, con evidencia estructurada. | Tabla de escenarios de PLAN sobre los 4 clientes del mock. |
| U8 | `core/formato.ts`: centavos a texto y explicación de cada alerta. | Test del ejemplo de PLAN ("bajó 38%: $4.120 vs $6.650"). |
| U9 | `core/cartera.ts`: fila, estado y orden (D12). | Orden esperado con los 4 clientes del mock. |
| U10 | `core/informe.ts`: modelo de datos del informe, sin formato visual. | Informe de c-salon y de c-restaurante contiene alerta y conciliación. |
| U11 | Decidir stack de UI (D17) y armar el esqueleto que llama solo a `crearProviders()`. | La app levanta y lista los 4 clientes. |
| U12 | Pantalla Cartera. | Se ve el orden de U9 en la app real. |
| U13 | Detalle de cliente con gráfico y alertas. | Se abre c-salon y se ve la alerta de caída. |
| U14 | Vista de conciliación. | Se ve el faltante de c-restaurante. |
| U15 | Informe y exportación a PDF. | Se genera el PDF y se abre. |
| U16 | Verificación de punta a punta (create-verification-skill), README, PR. | Los 4 escenarios se ven en la app. |

U3 a U10 no tocan la UI, así que se pueden probar solo con `npm test`.
