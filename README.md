# Panel de Fondeo (demo)

Panel de salud financiera y conciliación para una empresa que financia pequeños negocios.
Todos los datos son **simulados** (32 comercios ficticios en 5 sectores); no hay claves ni datos reales,
y la app no llama a ningún servicio externo: los envíos y el análisis son de demostración.

## Probar la demo
**Publicada en [panel-fondeo-ten.vercel.app](https://panel-fondeo-ten.vercel.app)**

| Usuario | Clave | Rol |
|---|---|---|
| `analista` | `Analista#Fondeo26` | Analista |
| `supervisor` | `Supervisor#Fondeo26` | Supervisor |
| `admin` | `Admin#Fondeo26` | Administrador |

Las tres se muestran también en la pantalla de login. Qué puede hacer cada una: [Roles y permisos](#roles-y-permisos).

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

## Capturas
Tomadas a 1500 px, con datos simulados.

| Login | Inicio |
|---|---|
| ![Pantalla de login con las tres cuentas de demostración](docs/capturas/login.webp) | ![Inicio: indicadores de la cartera y cobranza semanal](docs/capturas/inicio.webp) |

| Sector | Detalle del comercio |
|---|---|
| ![Sector Gastronomía: indicadores, filtros y tarjetas de comercio](docs/capturas/sector.webp) | ![Detalle de un comercio con su alerta de conciliación](docs/capturas/comercio.webp) |

| Informe IA (demostración) | Agentes |
|---|---|
| ![Panel del análisis mensual de un comercio](docs/capturas/informe-ia.webp) | ![Sección Agentes con sus indicadores y tarjetas](docs/capturas/agentes.webp) |

| Mi perfil | |
|---|---|
| ![Mi perfil de un Supervisor](docs/capturas/perfil.webp) | |

## En el celular
Tomadas a 390 x 844, con la cuenta de Supervisor.

| Inicio | Menú | Detalle del comercio |
|---|---|---|
| ![Inicio en el celular con los indicadores de a dos](docs/capturas/celular-inicio.webp) | ![Menú deslizante abierto en el celular](docs/capturas/celular-menu.webp) | ![Encabezado e indicadores de un comercio en el celular](docs/capturas/celular-comercio.webp) |

## Estado
La demo está publicada en Vercel, terminada y revisada de punta a punta con los tres roles (D122). La app también se probó en un celular y se probaron los sonidos, y funcionan bien. Lo que no se probó: una llamada real a la API de Claude.

## Cómo correrla
Requiere Node.js 26 (la versión fijada en `engines`).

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

No hace falta crear un `.env` para `npm run dev`: sin él usa datos simulados y las credenciales de demo. La versión de producción (`npm start`) exige `AUTH_SECRETO` (ver "Publicar en Vercel"); en PowerShell, antes de arrancar: `$env:AUTH_SECRETO = 'una-cadena-larga-al-azar'`.

## Roles y permisos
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
- Encabezado con la foto del sector y 6 KPI (Comercios, Monto prestado, Saldo por cobrar, En Riesgo, Candidatos a renovar y Venta semanal estimada).
- Chips de subrubro (solo los que tienen comercios), búsqueda por nombre y orden Alfabético / Mejor a peor / Peor a mejor. Los tres viven en la URL.
- Una tarjeta por comercio: estado, subrubro, chip "Acepta cripto" si corresponde, ventas de 30 días con su mini línea (promedio móvil de 7 días), cobertura, préstamo, próximo pago, % pagado y alertas.
- `/rubro/[rubro]` redirige a su sector. Las direcciones viejas `/sector/servicios` y `/sector/minorista` redirigen a Comercio y servicios.

### Detalle del comercio (`/comercio/[id]`)
- **Encabezado** con migas, chips, estado con su motivo y las acciones **Informe IA**, **Agentes** y **Descargar PDF**. Si se llega desde la bandeja de Agentes, las migas vuelven a ella.
- **KPI**: ventas a 30, 7 y 90 días con su variación, ticket promedio, cobertura de la cuota y mejor y peor día.
- **Alertas**: caída de ventas, cobertura baja, diferencias de conciliación y pagos atrasados, cada una con sus números.
- **Renovación**: candidato a renovar, "puede aplicar, no recomendado" (con los motivos) o la fecha en que podrá; la regla es haber pagado al menos 70%.
- **Gráficos**: ventas diarias caja / web en barras, líneas o área, con promedio móvil de 7 días y selector de 30 / 60 / 90 días; medios de pago en barra o dona y producto más vendido, cada uno con su período; dona de Caja vs Web.
- **Préstamo y pagos**, **Estimaciones** a 4 semanas (siempre rotuladas como estimación; en Turismo incluyen la temporada) y **Conciliación** de las últimas 4 semanas cerradas.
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
32 comercios con escenarios a propósito: Agropecuario 5, Comercio y servicios 14, Gastronomía 5, Salud 4 y Turismo y hospedaje 4. Turismo tiene temporada alta de diciembre a abril, que se nota en los gráficos y que la proyección de ventas incluye (ver "Temporada en la proyección"). Algunos para mirar: **Salón Bella Vista** (caída de ventas de ~40%), **Restaurante El Coquí** (deposita ~25% menos del efectivo vendido) y **Finca Los Robles** (candidato a renovar).

### Temporada en la proyección
La proyección de ventas (detalle, Informe IA, sus PDF y la tarjeta del Sector) aplica un factor por mes en **Turismo y hospedaje**: 100 de diciembre a abril, 55 en mayo y noviembre y 40 de junio a octubre (`core/estacionalidad.ts`). A las semanas vendidas se les quita su factor, se promedian y a cada día estimado se le aplica el suyo. Los demás sectores no tienen temporada. **Los factores salen de los datos simulados**, no de una historia real, y la proyección sigue sin considerar tendencia ni feriados. La cobranza proyectada de la cartera no usa temporada.

### Salud: solo ventas y pagos del comercio
En el sector **Salud** la app maneja únicamente las **ventas y los pagos del comercio**: cuánto vendió, por qué medio y cómo paga su préstamo. **Nunca** guarda ni muestra datos de pacientes (nombres, diagnósticos, recetas, historiales). Los productos de la demo son líneas de venta del negocio ("Consultas", "Medicamentos sin receta"), no registros de personas. Si en la fase 2 se conecta un sistema real, el contrato de ventas debe seguir entregando solo montos, fechas, medio de pago y línea de producto.

## Estructura del proyecto
```
src/
  domain/      modelo (types.ts) y helpers de fechas
  providers/   interfaces.ts (contratos), mock/ (datos simulados), claude/ (análisis con la API, apagado por defecto), index.ts (elige cuál)
  core/        lógica de negocio pura y sus tests
  ui/          componentes, acciones de servidor, carga de datos, PDF, preferencias y sonido
  app/         rutas de Next.js (App Router) y globals.css
  proxy.ts     redirige a /login sin sesión y pasa ?fecha= al servidor
public/fondos/ imágenes originales y sus versiones generadas
scripts/       generar-imagenes.mjs y sin-red.mjs (los tests no salen a internet)
docs/          PLAN.md, DECISIONES.md, ARRANQUE.md (histórico) y capturas/
```

Usa Next.js 16, React 19, TypeScript, `pdfkit` y `react-grid-layout`. Los tests van junto al código (`*.test.ts`). El dinero se maneja en centavos enteros y las fechas como `YYYY-MM-DD`.

## Cómo se conectan las APIs reales
La app solo depende de los contratos de `src/providers/interfaces.ts`: `clientes`, `ventas` (caja y web), `banco`, `pagos` (cuotas cobradas), `billetera` (cripto), `analisis`, `envios`, `fechaCorte` y `primerDia`. Hoy los cumple `src/providers/mock`.

1. Crea `src/providers/<nombre>/` con una implementación de cada contrato (por ejemplo ventas de Square, Clover, Stripe o Shopify combinadas detrás de `VentasProvider`, y el banco detrás de `BancoProvider`).
2. Agrega el caso `real` en `src/providers/index.ts`, el único lugar que elige la implementación.
3. Pon `PROVIDERS=real` y las claves en `.env` (nombres sugeridos en `.env.example`). `.env` está en `.gitignore`: nunca subas valores reales.

La lógica de negocio, las pantallas y los PDF no cambian: leen todo a través de `src/ui/datos/cargarCartera.ts`.

Dos contratos más se cambian igual, y siempre del lado del servidor:
- **Análisis con Claude:** ya está implementado en `src/providers/claude/`; se activa con `PROVIDERS=claude` y la clave. Ver "Conectar el análisis con la API de Claude".
- **Email y WhatsApp:** un `EnviosProvider` real que reciba solo el contenido de lista blanca.

## Conectar el análisis con la API de Claude
La conexión está implementada: **para activarla solo hay que cargar la clave**. Se probó únicamente con respuestas simuladas; **nunca se hizo una llamada real a la API**. Sin configurar nada, la demo sigue usando las reglas de demostración y no sale a internet.

### Qué queda por hacer
1. Crea una clave en la [consola de Anthropic](https://platform.claude.com/), con saldo o facturación activa.
2. Cárgala en el servidor como `ANTHROPIC_API_KEY` y pon `PROVIDERS=claude`: en `.env` en tu máquina, o en las variables de entorno del hosting. **La clave nunca va al navegador** ni al repo; no le pongas el prefijo `NEXT_PUBLIC_`.
3. Reinicia la app, abre el **Informe IA** de un comercio y confirma que diga "Entrada y cierre redactados con IA". Si dice "Análisis de demostración", el registro del servidor tiene el motivo. Revisa el texto y el consumo real en la consola: es la primera prueba contra la API.

Antes de usar datos reales, ver "Antes de usar datos reales".

### Cómo funciona
**Los hechos los escribe el código; Claude solo pone la cortesía alrededor.** Todo lo que afirma algo (cifras, fechas, cantidad de cuotas, estado, si subió o bajó) se arma en `core/` con los datos y sale tal cual. Claude no recibe ningún dato: ni cifras, ni nombres, ni las frases ya armadas. Solo llena huecos:

| Texto | Huecos que llena Claude |
|---|---|
| Análisis de un comercio y resumen de la cartera | Una entrada y un cierre |
| Mensajes de los agentes | Saludo, transición y despedida |

- **Control de cada hueco** (`core/redaccion.ts`). Se rechaza si trae una cifra (en dígitos o en palabras), una fecha o un plazo, un nombre propio, una palabra sobre pagos, cuotas, préstamos, ventas o cambios, un verbo con el que se afirma algo ("es", "está", "tienes", "vas"), una negación ("no", "ya", "nada"), presión ("consecuencias", "urgente") o una palabra interna ("riesgo", "alerta"). También si pasa de 200 caracteres o usa otra cosa que letras y puntuación. Ante un solo rechazo sale la plantilla completa.
- **En la bandeja se ve el origen de cada línea.** "Ver mensaje" resalta lo que viene de los datos y subraya con puntos lo que redactó Claude; lo que no lleva marca es texto fijo de la plantilla.
- **Respaldo.** Sin clave, con error de red o de la API, después de 15 segundos, con una respuesta incompleta o mal formada, o con un texto rechazado, sale el análisis de demostración o la plantilla. El motivo queda en el registro del servidor (`[claude]`), sin la clave. Tras un fallo no se vuelve a llamar por 5 minutos.
- **Se genera una vez y se reutiliza.** Los huecos se guardan por comercio (o cartera), período e instrucciones. La pantalla y el PDF muestran el mismo texto.
- **Se envía lo que se aprobó.** El primer texto que se muestra o prepara de cada mensaje queda guardado y es el que se envía. Al rechazarlo se descarta.

### Qué no se puede garantizar
- **El control mira palabras, no el significado.** Es una lista de lo prohibido: una frase que afirme algo con otras palabras pasa. Por ejemplo, "Tu negocio marcha de maravilla" no usa ninguna.
- **El tono no se comprueba.** Un saludo frío, demasiado alegre para un aviso de atraso o mal escrito pasa. Eso lo cubre la aprobación de una persona, obligatoria para lo que va a clientes.
- **El resumen diario no se aprueba** (es interno): sus huecos solo pasan el control automático. Lo mismo la entrada y el cierre del análisis en pantalla y en los PDF.
- **Los hechos son tan buenos como los datos.** Que salgan del código no corrige un dato mal cargado.
- **El control puede rechazar de más** (una cortesía normal con una palabra de la lista); entonces sale la plantilla. Cuántas veces pasa con el modelo real no se ha medido.

### Antes de publicarla
- **Guardado en disco.** Con `PROVIDERS=claude` los textos se guardan en `.datos/`, fuera de git, sin cifrar y sin limpieza automática. En Vercel van a la carpeta temporal y se pueden reiniciar (ver "Publicar en Vercel"). En un hosting sin disco persistente (serverless) o con varias instancias hace falta una base de datos que implemente `AlmacenTextos` (`src/providers/interfaces.ts`); si no, se paga de nuevo y se puede perder el texto aprobado.
- **Combinar con datos reales.** `PROVIDERS` elige el conjunto completo y el caso `claude` usa los datos de la demostración. Cuando exista `real`, ese caso debe usar `analisisClaude()`, `redaccionClaude()` y un almacén en base de datos.

### Modelo y costo
Usa **Claude Haiku 5.5** (`claude-haiku-5-5`) con esfuerzo bajo. Precios en USD por millón de tokens, a diciembre de 2026; confírmalos en la [página oficial de precios](https://platform.claude.com/docs/en/about-claude/pricing).

| Pedidos de hasta 100.000 tokens | Entrada | Salida |
|---|---|---|
| Normal | 0.10 | 0.50 |
| Batch API | 0.05 | 0.25 |

Por encima de 100.000 tokens de entrada, el precio es cinco veces mayor.

Por ejemplo, 3.000 tokens de entrada y 1.000 de salida cuestan **USD 0.0008**. Es una estimación, no una medición: el razonamiento del modelo se cobra como salida.

Para bajar más el costo, sin implementar todavía:
- **Batch API** para lo programado (50% de descuento; puede tardar hasta 24 horas, así que no sirve para el panel).
- **Prompt caching** de las instrucciones fijas. Hoy son cortas y probablemente no lleguen al mínimo del modelo para guardarse.

### Los otros tres agentes
Están conectados y **se activan con la misma clave**, sin pasos extra. Igual que el análisis, se probaron solo con respuestas simuladas.

| Agente | Qué redacta Claude | Aprobación |
|---|---|---|
| Informe al prestamista | Entrada y cierre del resumen de la cartera | Obligatoria, como hoy |
| Informe mensual al cliente | Saludo, transición y despedida | Obligatoria con IA |
| Cobranza preventiva | Saludo, transición y despedida, con el tono de su escalón | Obligatoria con IA |
| Resumen diario del analista | Saludo, transición y despedida | No la lleva: es interno |

- **No viaja ningún dato.** Claude recibe las instrucciones (qué agente es y, en cobranza, qué escalón) y los nombres de los huecos.
- **Aprobar lo que se vio.** La cobranza se redacta al prepararla. En la bandeja, el informe mensual y los mensajes combinados se redactan al abrir "Ver mensaje" o al primer intento de aprobarlos, que no envía y pide revisarlos.
- **Costo.** Preparar la cobranza hace una llamada por comercio con aviso (5 en la demo), y su vista previa hasta 3. Lo ya redactado se reutiliza.

Qué falta para usarlos de verdad:
1. La primera prueba contra la API: revisar el tono de cada escalón, medir cuántas respuestas rechaza el control y ajustar las instrucciones (`core/redaccionMensajes.ts`).
2. Que alguien de la empresa apruebe el tono de cobranza (legal/compliance).
3. Leer cada mensaje antes de aprobarlo: ver "Qué no se puede garantizar".
4. Envíos reales (email y WhatsApp) y guardado en base de datos, como se explica arriba.

### Antes de usar datos reales
Hoy a Claude no le llega ningún dato de clientes. Aun así, la empresa debe **aprobar el uso de un proveedor externo** para redactar mensajes a sus clientes (legal/compliance). Si más adelante se le mandan datos, eso se revisa aparte (contrato, retención y aviso a los clientes); en Salud, nunca datos de pacientes.

## Publicar en Vercel
La demo está publicada en [panel-fondeo-ten.vercel.app](https://panel-fondeo-ten.vercel.app) sin cambiar la configuración de build, y cada `git push` a `main` la actualiza.

**Plan Hobby:** Vercel lo limita a uso personal y no comercial ([condiciones](https://vercel.com/docs/limits/fair-use-guidelines)). Si la demo es para una empresa o para vender el producto, hace falta el plan Pro.

### Variables de entorno
| Variable | Valor para la demo | Para qué |
|---|---|---|
| `AUTH_SECRETO` | Una cadena al azar (abajo) | **Obligatoria.** Firma la cookie de sesión. Sin ella, o con el valor de demo del código, en producción toda la app responde 503 con el motivo. |
| `PROVIDERS` | `mock` | Datos, análisis y mensajes de demostración. Es el valor por defecto; cargarlo lo deja explícito. |
| `ANTHROPIC_API_KEY` | No la cargues | Solo con `PROVIDERS=claude`. En una demo pública cualquiera que entre puede generar costo. |

No hay otras: `VERCEL` la define Vercel sola. Los nombres de `.env.example` de otras integraciones todavía no se usan.

Para generar el secreto en PowerShell (copia el resultado al portapapeles):

```powershell
$b = New-Object byte[] 32
[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
[Convert]::ToBase64String($b) | Set-Clipboard
```

No lo guardes en el repo ni lo compartas. Si lo cambias, las sesiones abiertas se cierran.

### Pasos para publicar otra copia
1. En [vercel.com](https://vercel.com), entra con tu cuenta de GitHub.
2. **Add New… > Project** e importa el repositorio `panel-fondeo`.
3. Deja **Framework Preset: Next.js** y los comandos por defecto.
4. En **Environment Variables**, agrega `AUTH_SECRETO` y `PROVIDERS`.
5. **Deploy**.
6. Abre la dirección publicada, entra con una cuenta de demo y descarga un PDF.

Si ves el error de `AUTH_SECRETO`, cárgalo en **Settings > Environment Variables** y haz **Redeploy**: un cambio de variables no afecta a lo ya publicado. Después, cada `git push` a `main` se publica solo.

### Qué cambia en la demo publicada
- **Cualquiera con la dirección puede entrar:** las tres cuentas se muestran en el login. Los datos son simulados.
- **Lo guardado se puede reiniciar.** Con `PROVIDERS=claude` los textos van a la carpeta temporal de cada instancia (no a `.datos/`), que Vercel borra cuando quiere. Un texto redactado o aprobado puede perderse, volver a generarse (y cobrarse) o no coincidir con el que viste. Para eso hace falta una base de datos.
- **El bloqueo por intentos fallidos no es confiable:** el conteo vive en la memoria de cada instancia.
- La bandeja, la actividad, las preferencias y el diseño siguen en el navegador de cada persona, igual que en local.

## Qué falta para producción
- **Autenticación real.** Hacen falta usuarios y claves en una base (o un proveedor de identidad), el conteo de intentos en un servicio y claves nuevas.
- **Base de datos** con las ventas, depósitos, pagos y alertas históricas, y sincronización programada.
- **Envíos reales** y un programador que dispare los agentes.
- **Configuración, bandeja, historial, actividad y diseño del detalle en el servidor.** Hoy viven en el `localStorage` del navegador.
- **Activar y probar la redacción con la API de Claude** (análisis y los cuatro agentes).
- **Factores de temporada calculados con historia real** de cada sector (hoy salen de los datos simulados).
- Las integraciones reales, con manejo de errores, reintentos y límites de las APIs.

## Más documentación
- [`docs/PLAN.md`](docs/PLAN.md): especificación inicial.
- [`docs/DECISIONES.md`](docs/DECISIONES.md): decisiones D1–D135.
- [`CLAUDE.md`](CLAUDE.md): arquitectura y reglas para trabajar con Claude Code.
