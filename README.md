# Panel de Fondeo (demo)

Panel de salud financiera y conciliación para una empresa que financia pequeños negocios.
Todos los datos son **simulados** (32 comercios ficticios en 5 sectores); no hay claves ni datos reales,
y la app no llama a ningún servicio externo: los envíos y el análisis son de demostración.

## Qué problema resuelve
Quien fondea a un pequeño negocio cobra en cuotas semanales y necesita saber, sin llamar al cliente,
si va a poder pagar. Hoy esa información está repartida entre la caja, la tienda web, el banco y
el sistema de cobranza. Este panel la junta y responde:

- ¿Las ventas del comercio están sanas o cayeron?
- ¿Alcanzan para cubrir la cuota semanal?
- ¿Lo vendido en efectivo y tarjeta llega al banco? ¿Falta dinero en los depósitos?
- ¿Va al día con las cuotas? ¿Cuándo saldará? ¿Puede volver a aplicar?
- ¿Cómo va la cobranza de toda la cartera y qué hay que hacer hoy?

Cada comercio recibe un estado: **Riesgo**, **Atención** o **Estable**, con la evidencia de cada alerta.

## Cómo correrla
Requiere Node.js 22.6 o superior.

```bash
npm install
npm run dev        # http://localhost:3000
```

En Windows con PowerShell usa `npm.cmd` en lugar de `npm` (PowerShell puede bloquear `npm.ps1`).

Otros comandos:

```bash
npm test                            # tests (node --test, sin dependencias de test)
npm run typecheck                   # TypeScript
npm run build && npm start          # versión de producción
node scripts/generar-imagenes.mjs   # regenera las imágenes de la marca y los favicons desde public/fondos
```

No hace falta crear un `.env`: sin él usa datos simulados y las credenciales de demo.

## Credenciales de demo
| Usuario | Clave | Rol |
|---|---|---|
| `analista` | `Analista#Fondeo26` | Analista |
| `supervisor` | `Supervisor#Fondeo26` | Supervisor |
| `admin` | `Admin#Fondeo26` | Administrador |

Las tres se muestran en la pantalla de login.

### Roles y permisos
| Acción | Analista | Supervisor | Administrador |
|---|---|---|---|
| Ver todas las pantallas, descargar los PDF y cambiar sus preferencias | Sí | Sí | Sí |
| Simular agentes y preparar mensajes | Sí | Sí | Sí |
| Aprobar o rechazar en la bandeja y en el historial de un comercio | No | Sí | Sí |
| Desactivar "Requiere aprobación" | No | Sí | Sí |

Hoy Supervisor y Administrador pueden hacer lo mismo. Los permisos se validan en el servidor con el rol de la cookie firmada, no solo en la interfaz: el Analista nunca envía un mensaje a un cliente ni al prestamista, así que lo que prepara queda pendiente de aprobación (D70, D71). El resumen diario del analista es interno y no necesita aprobación. Los botones que el rol no puede usar se ven en gris, con el motivo.

Los usuarios están en `src/core/usuariosSemilla.ts` (sin base de datos) y sus claves se guardan como hash scrypt. Cinco fallos seguidos por usuario o por IP bloquean cinco minutos; ese conteo es en memoria y en un entorno serverless no es confiable.

## Qué tiene la demo

### Login (`/login`)
- La validación corre en el servidor y emite una cookie `httpOnly` firmada (HMAC) con el rol, que vence a las 8 h.
- Toda ruta sin sesión válida redirige a `/login`, también los PDF.
- **No es autenticación real** (ver "Qué falta para producción").

### Barra lateral y fondo
- Barra flotante de vidrio con Inicio, Agentes y los 5 sectores; cada sector muestra cuántos comercios tiene en Riesgo. Un marco se desliza hasta la pantalla activa.
- Abajo, tu nombre y tu rol, con el menú de perfil: "Mi perfil", "Preferencias" y "Cerrar sesión".
- Detrás de todo el panel y del login hay un fondo con foto, burbujas quietas y la marca B2B como marca de agua. La foto de la barra deriva despacio; se detiene con `prefers-reduced-motion` y con la pestaña oculta.

### Inicio (`/`): tablero de la cartera
- **Portada** con el logo B2B, saludo según la hora de Puerto Rico con el nombre de quien entró, una frase resumen ("9 comercios requieren atención hoy · 6 candidatos a renovar"), la fecha de los datos y los botones **Informe IA** y **Agentes**.
- **6 tarjetas de KPI**: Monto prestado, Saldo por cobrar, Cobrado este mes (con el % de lo esperado), Cuotas atrasadas, Candidatos a renovar y Estado de la cartera.
- **Cobranza semanal**: cuotas esperadas contra cobradas, con la línea del % de cobranza y selector de 4 / 8 / 12 / 16 semanas.
- **Sectores**: una tarjeta con foto por sector (Agropecuario, Comercio y servicios, Gastronomía, Salud, Turismo y hospedaje), con monto prestado, saldo por cobrar, candidatos y el conteo por estado.
- **Listas de acción**: *Requieren atención*, *Candidatos a renovar* (el botón "Llamar" solo muestra un teléfono ficticio) y *Próximos pagos (7 días)*.

### Sector (`/sector/[sector]`)
- Encabezado con la foto del sector y 5 KPI (Comercios, Monto prestado, Saldo por cobrar, En Riesgo, Candidatos a renovar).
- Chips de subrubro (solo los que tienen comercios), búsqueda por nombre y orden Alfabético / Mejor a peor / Peor a mejor. Los tres viven en la URL.
- Una tarjeta por comercio: estado, subrubro, chip "Acepta cripto" si corresponde, ventas de 30 días con su mini línea (promedio móvil de 7 días), cobertura, préstamo, próximo pago, % pagado y alertas.
- `/rubro/[rubro]` redirige a su sector. Las direcciones viejas `/sector/servicios` y `/sector/minorista` redirigen a Comercio y servicios.

### Detalle del comercio (`/comercio/[id]`)
- **Encabezado** con migas, chips, estado con su motivo y las acciones **Informe IA**, **Agentes** y **Descargar PDF**. Si se llega desde la bandeja de Agentes, las migas vuelven a ella.
- **KPI**: ventas a 30, 7 y 90 días con su variación, ticket promedio, cobertura de la cuota y mejor y peor día.
- **Alertas**: caída de ventas, cobertura baja, diferencias de conciliación y pagos atrasados, cada una con sus números.
- **Renovación**: candidato a renovar, "puede aplicar, no recomendado" (con los motivos) o la fecha en que podrá; la regla es haber pagado al menos 70%.
- **Gráficos**: ventas diarias caja / web en barras, líneas o área, con promedio móvil de 7 días y selector de 30 / 60 / 90 días; medios de pago en barra o dona y producto más vendido, cada uno con su período; dona de Caja vs Web.
- **Préstamo y pagos**, **Estimaciones** a 4 semanas (siempre rotuladas como estimación) y **Conciliación** de las últimas 4 semanas cerradas.
- **Personalizar vista**: el botón chico bajo el encabezado permite mover las tarjetas y cambiar su ancho, con ratón o teclado. El diseño se guarda en el navegador. Bajo 720 px las tarjetas se apilan y no se ofrece editar.

### Informe IA
Panel lateral con análisis de **demostración**: reglas escritas a mano, sin IA ni llamadas externas, y siempre rotulado como tal.
- **Por comercio**: *Análisis mensual* (titular, puntos sobre ventas, medios, producto, pagos y alertas, y una recomendación) y *Proyección* a 60, 90 o 120 días.
- **De la cartera** (botón en Inicio): *Mensual* (cobranza, sectores, principales riesgos y acciones de hoy) y *Proyección* de cobranza a 30, 60 y 90 días.

### Agentes (`/agentes`): bandeja y actividad
Todo es simulado: no sale ningún mensaje y no hay programador real, así que cada agente corre con "Simular ahora".

| Agente | Qué arma | Para quién | Aprobación |
|---|---|---|---|
| Informe mensual al cliente | Ventas, pagos y saldo del mes | Cada comercio | Sí, salvo que un Supervisor o Administrador la desactive |
| Informe al prestamista | Resumen de la cartera, con PDF | Prestamista | Sí |
| Cobranza preventiva | Recordatorio antes de la cuota, aviso amable y aviso firme; desde 10 días de atraso, además una tarea para el analista (escalones editables) | Cliente con cuota por vencer o atrasada | Sí |
| Resumen diario del analista | Las acciones de hoy | Analista (interno) | No |

- **Tarjetas y KPI**: pendientes de aprobación, agentes activos y ejecutados en la fecha. Cada tarjeta tiene su interruptor, próxima ejecución, último resultado y configuración; los de prestamista, cobranza y resumen diario tienen vista previa.
- **Bandeja de aprobación**: un mensaje por cliente y día (el informe y la cobranza se combinan). Filtros Todos / Informe mensual / Cobranza / Prestamista, secciones por tipo, bloque "Requieren contacto directo", "Ver mensaje" con el texto exacto que saldría, aprobar o rechazar, y aprobación en lote con confirmación.
- **Actividad**: qué hizo cada agente, cuándo, quién lo preparó y quién lo aprobó.
- El botón **Agentes** de cada comercio configura su informe mensual (día 1 a 28, Email o WhatsApp, vista previa, historial). El botón **Agentes** de Inicio abre la **Central de envíos**, con todos los comercios a la vez; desde ahí se aprueba en la bandeja.
- La configuración, la bandeja, el historial y la actividad se guardan en `localStorage`: sirve para la demo, no es un registro de envíos ni de auditoría.

**Separación de datos (lo que ve el cliente).** Cada mensaje sale de una lista blanca, y el servidor lo vuelve a armar: del navegador solo llega qué mensaje es.
- **Informe mensual** (`core/informeParaCliente.ts`): ventas del mes y su variación, medios de pago, producto más vendido, pagos realizados, saldo, próxima cuota y fecha estimada de saldo. Nunca atrasos.
- **Aviso de cobranza** (`core/avisoParaCliente.ts`): además, la cuota atrasada, el monto y los días del propio comercio.
- **Ninguno incluye** estado o riesgo, alertas, conciliación, cobertura, renovación, notas internas ni datos de otros comercios. Los tests lo comprueban con los 32 comercios.

### Fecha de los datos (calendario)
El chip "Datos al 13 dic 2026" abre un calendario. Se puede elegir del 12 sep 2026 (28 días de historia) al 13 dic 2026. Toda la app, los PDF y los agentes se recalculan a esa fecha; vive en la URL (`?fecha=`) y los enlaces internos la conservan. Con una fecha anterior aparece una banda con "Volver a hoy". Sin 70 días de historia no se evalúa la caída de ventas, y el detalle lo dice.

### Preferencias
En el menú de perfil y en "Mi perfil", para todos los roles: tamaño de letra (Normal 15 px, Grande 17 px, Muy grande 19 px), sonidos (activados por defecto) y volumen. Se guardan en el navegador.

### Mi perfil (`/perfil`)
Cada usuario ve solo su perfil, el de su sesión. Muestra el nombre (inventado), el usuario y el rol; qué puede hacer ese rol, sacado de los mismos permisos que valida el servidor; el último ingreso (**simulado**) con "Cerrar sesión"; un botón que abre Preferencias, y "Cambiar contraseña" deshabilitado hasta conectar un sistema real.

### PDF
Todos se arman en el servidor con `pdfkit` y exigen sesión:

| Ruta | Qué descarga |
|---|---|
| `/informe/[id]/pdf` | Informe del comercio para el prestamista |
| `/informe/[id]/analisis/pdf?mes=&dias=` | Análisis mensual y proyección del comercio |
| `/informe/[id]/cliente/pdf?mes=` | Resumen que recibe el cliente (solo la lista blanca) |
| `/informe/cartera/resumen/pdf` | Resumen de la cartera |

### Cobros en cripto
La demo simula cobros y pagos de cuotas en USDC/USDT en seis comercios (los de sufijo `-5`, más Moda Isleña y Tours Isla Bonita). **Es simulado:** no hay billeteras, blockchain ni claves reales, y los hashes son inventados. Las ventas en cripto no se esperan en el banco: la conciliación las compara, aparte, con las transferencias recibidas en la billetera del comercio (`BilleteraProvider`). Para conectarlo en la fase 2 se implementa ese contrato solo del lado del servidor, leyendo una blockchain pública o un procesador de pagos cripto, sin guardar claves privadas.

Antes de usarlo con dinero real, la empresa debe revisar con legal/compliance la regulación aplicable, la conversión a dólares y la contabilidad.

### Datos simulados
32 comercios con escenarios a propósito: Agropecuario 5, Comercio y servicios 14, Gastronomía 5, Salud 4 y Turismo y hospedaje 4. Turismo tiene temporada alta de diciembre a abril, que se nota en los gráficos (la proyección no modela estacionalidad). Algunos para mirar: **Salón Bella Vista** (caída de ventas de ~40%), **Restaurante El Coquí** (deposita ~25% menos del efectivo vendido) y **Finca Los Robles** (candidato a renovar).

### Salud: solo ventas y pagos del comercio
En el sector **Salud** la app maneja únicamente las **ventas y los pagos del comercio**: cuánto vendió, por qué medio y cómo paga su préstamo. **Nunca** guarda ni muestra datos de pacientes (nombres, diagnósticos, recetas, historiales). Los productos de la demo son líneas de venta del negocio ("Consultas", "Medicamentos sin receta"), no registros de personas. Si en la fase 2 se conecta un sistema real, el contrato de ventas debe seguir entregando solo montos, fechas, medio de pago y línea de producto.

## Estructura del proyecto
```
src/
  domain/      modelo (types.ts) y helpers de fechas
  providers/   interfaces.ts (contratos), mock/ (datos simulados), claude/ (reservado para la fase 2), index.ts (elige cuál)
  core/        lógica de negocio pura y sus tests
  ui/          componentes, acciones de servidor, carga de datos, PDF, preferencias y sonido
  app/         rutas de Next.js (App Router) y globals.css
  proxy.ts     redirige a /login sin sesión y pasa ?fecha= al servidor
public/fondos/ imágenes originales y sus versiones generadas
scripts/       generar-imagenes.mjs
docs/          PLAN.md, DECISIONES.md y ARRANQUE.md (histórico)
```

Usa Next.js 16, React 19, TypeScript, `pdfkit` y `react-grid-layout`. Los tests van junto al código (`*.test.ts`). El dinero se maneja en centavos enteros y las fechas como `YYYY-MM-DD`.

## Cómo se conectan las APIs reales
La app solo depende de los contratos de `src/providers/interfaces.ts`: `clientes`, `ventas` (caja y web), `banco`, `pagos` (cuotas cobradas), `billetera` (cripto), `analisis`, `envios`, `fechaCorte` y `primerDia`. Hoy los cumple `src/providers/mock`.

1. Crea `src/providers/<nombre>/` con una implementación de cada contrato (por ejemplo ventas de Square, Clover, Stripe o Shopify combinadas detrás de `VentasProvider`, y el banco detrás de `BancoProvider`).
2. Agrega el caso `real` en `src/providers/index.ts`, el único lugar que elige la implementación.
3. Pon `PROVIDERS=real` y las claves en `.env` (nombres sugeridos en `.env.example`). `.env` está en `.gitignore`: nunca subas valores reales.

La lógica de negocio, las pantallas y los PDF no cambian: leen todo a través de `src/ui/datos/cargarCartera.ts`.

Dos contratos más se cambian igual, y siempre del lado del servidor:
- **Análisis con Claude:** `src/providers/claude/` es el lugar reservado. La clave va en una variable de entorno, la salida se valida con el mismo tipo que el análisis de demostración y los números salen del núcleo (el modelo solo los explica). Ver "Conectar el análisis con la API de Claude".
- **Email y WhatsApp:** un `EnviosProvider` real que reciba solo el contenido de lista blanca.

## Conectar el análisis con la API de Claude
Hoy el **Informe IA** usa reglas de demostración, sin IA. Lo que sigue describe cómo conectarlo; **todavía no está implementado**.

### Qué ya está listo y qué falta
| Pieza | Hoy |
|---|---|
| Contrato `AnalisisProvider` (`src/providers/interfaces.ts`): `analizarMes(informe, mes)` y `resumirCartera(informe)` | Listo. Lo usan el panel, los PDF y el informe al prestamista, a través de `src/ui/datos/cargarCartera.ts` |
| Tipos de salida `AnalisisMensual` y `ResumenCartera`, con `origen.tipo` `'demo'` o `'claude'` | Listos. La pantalla y los PDF muestran `origen.etiqueta` |
| `analisisClaude()` en `src/providers/claude/analisisClaude.ts` | Lugar reservado: las dos funciones solo lanzan un error |
| `case 'claude'` en `crearProviders()` (`src/providers/index.ts`) | Solo un comentario |
| SDK de Anthropic (`@anthropic-ai/sdk`) | No instalado |
| Respaldo si la API falla y guardado de los análisis | No existen |

### Pasos
1. Crea una clave en la [consola de Anthropic](https://platform.claude.com/).
2. Cárgala en el servidor como `ANTHROPIC_API_KEY`: en `.env` en tu máquina, o en las variables de entorno del hosting. **La clave nunca va al navegador** ni al repo; no le pongas el prefijo `NEXT_PUBLIC_`.
3. Instala el SDK (`npm install @anthropic-ai/sdk`) e implementa las dos funciones de `analisisClaude.ts`. Es la parte de programación que falta.
4. Activa el caso en `crearProviders()`, cambiando solo el análisis, y pon `PROVIDERS=claude`:
   ```ts
   case 'claude':
     return { ...providersMock, analisis: analisisClaude() };
   ```
   `PROVIDERS` elige el conjunto completo: cuando existan datos reales, ese caso (o `real`) debe combinar las fuentes reales con `analisisClaude()`.

### Cifras y respaldo
- **Los números los sigue calculando `core/`**, con sus tests. Claude recibe las cifras ya calculadas y solo redacta: titular, texto de los puntos y recomendación. Los valores destacados y sus colores (`clave`, `tono`), la cobranza, las acciones y las proyecciones deben salir del código, no de la respuesta del modelo.
- Pedirlo en las instrucciones no garantiza que no invente una cifra. La implementación debe pedir salida estructurada, validarla y **rechazar cualquier monto o porcentaje que no esté en la entrada**.
- **Respaldo:** si la API falla, tarda demasiado, se niega o la respuesta no pasa la validación, `analisisClaude()` debe devolver el análisis de demostración (`redactarAnalisisDemo`, `redactarResumenCarteraDemo`), que sale rotulado como tal. Hay que escribirlo: hoy un error muestra un aviso en el panel y rompe la descarga de los PDF del análisis y de la cartera.

### Modelo y costo
Recomendado por costo: **Claude Haiku 5.5** (`claude-haiku-5-5`). Precios en USD por millón de tokens, a diciembre de 2026; confírmalos en la [página oficial de precios](https://platform.claude.com/docs/en/about-claude/pricing).

| Pedidos de hasta 100.000 tokens | Entrada | Salida |
|---|---|---|
| Normal | 0.10 | 0.50 |
| Batch API | 0.05 | 0.25 |

Por encima de 100.000 tokens de entrada, el precio es cinco veces mayor.

Un análisis usa unos pocos miles de tokens. Por ejemplo, 3.000 de entrada y 1.000 de salida cuestan **USD 0.0008**, menos de USD 0.001. Es una estimación, no una medición: el razonamiento del modelo se cobra como salida, así que conviene usar un esfuerzo bajo (`effort: 'low'`) y revisar el consumo real en la respuesta (`usage`).

### Cómo bajar costos
- **Guardar cada análisis y generarlo una vez por mes.** Es lo primero que hay que hacer. Hoy el panel lo pide al servidor cada vez que se carga la página y se abre, y la descarga del PDF lo vuelve a pedir: con la API se pagaría cada vez y el PDF podría decir algo distinto de la pantalla. Hace falta guardarlo (por comercio, mes y fecha de datos) en una base.
- **Batch API** para los informes mensuales: 50% de descuento. Responde de forma asíncrona (puede tardar hasta 24 horas), así que sirve para lo programado, no para el panel.
- **Prompt caching** para las instrucciones fijas: leerlas del caché cuesta el 10% del precio de entrada y escribirlas, un 25% más (caché de 5 minutos). Solo ahorra si se hacen varios pedidos seguidos y las instrucciones superan el mínimo del modelo (512 tokens; confírmalo en la documentación).

### Los agentes
Lo mismo aplica a los textos de los agentes: con la API, Claude redactaría a partir de los datos ya calculados.

| Agente | Texto hoy | Para redactarlo con Claude |
|---|---|---|
| Informe al prestamista | Plantilla (`core/informePrestamista.ts`) sobre `resumirCartera` | El titular y los puntos salen de Claude al activar el análisis |
| Informe mensual al cliente | Plantilla (`core/informeParaCliente.ts`) | Hace falta un contrato nuevo de redacción |
| Cobranza preventiva | Plantilla (`core/avisoParaCliente.ts`) | Igual |
| Resumen diario del analista | Plantilla (`core/resumenDiario.ts`) | Igual |

- **Los envíos siguen requiriendo aprobación**, con las reglas de hoy: el resumen diario es interno y no la necesita, y un Supervisor o Administrador puede desactivarla para el informe mensual. Con texto generado conviene no desactivarla.
- **Hay que guardar el texto aprobado.** Hoy el servidor vuelve a armar el mensaje al enviar, y con plantillas sale idéntico. Un modelo puede redactarlo distinto cada vez: se debe guardar el texto que se mostró y enviar exactamente ese.
- Al modelo solo se le pasa la misma **lista blanca** que hoy ve cada destinatario.

### Antes de usar datos reales
La empresa debe **aprobar el envío de datos de sus clientes a un proveedor externo** (legal/compliance: contrato, retención y aviso a los clientes). Envía solo lo que el análisis necesita; en Salud, nunca datos de pacientes.

## Qué falta para producción
- **Autenticación real.** Hacen falta usuarios y claves en una base (o un proveedor de identidad), el conteo de intentos en un servicio y claves nuevas.
- **Definir `AUTH_SECRETO`** antes de publicar la app. Sin él, la cookie se firma con un valor de demo que está en el código, y cualquiera que lo lea podría fabricar una sesión.
- **Base de datos** con las ventas, depósitos, pagos y alertas históricas, y sincronización programada.
- **Envíos reales** y un programador que dispare los agentes.
- **Configuración, bandeja, historial, actividad y diseño del detalle en el servidor.** Hoy viven en el `localStorage` del navegador.
- **Análisis con la API de Claude** en lugar de las reglas de demostración.
- Las integraciones reales, con manejo de errores, reintentos y límites de las APIs.

## Más documentación
- [`docs/PLAN.md`](docs/PLAN.md): especificación inicial.
- [`docs/DECISIONES.md`](docs/DECISIONES.md): decisiones D1–D120.
- [`CLAUDE.md`](CLAUDE.md): arquitectura y reglas para trabajar con Claude Code.
