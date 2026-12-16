# Panel de Fondeo (demo)

Panel de salud financiera y conciliación para una empresa que financia pequeños negocios.
Todos los datos son **simulados** (32 comercios ficticios en 5 sectores); no hay claves ni datos reales,
y nada sale de la máquina: los envíos y el análisis son de demostración.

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

## Qué tiene la demo

### Login de demostración (`/login`)
- Usuario `analista`, clave `Analista#Fondeo26` (se muestran en la propia pantalla).
- La validación corre en el servidor y emite una cookie `httpOnly` firmada (HMAC), con vencimiento a las 8 h.
- Toda ruta sin sesión válida redirige a `/login`, también los PDF. "Cerrar sesión" está en el menú de perfil de la barra lateral.
- **No es autenticación real** (ver "Qué falta para producción").

### Inicio (`/`): tablero de la cartera
- **Portada** con saludo según la hora de Puerto Rico, una frase resumen ("5 comercios requieren atención hoy · 3 candidatos a renovar"), la fecha de corte y los botones **Informe IA** y **Agentes** (ver más abajo).
- **6 tarjetas de KPI**: Monto prestado, Saldo por cobrar, Cobrado este mes (con el % de lo esperado), Cuotas atrasadas, Candidatos a renovar y Estado de la cartera (barra Riesgo / Atención / Estable). Cada una cierra con una línea al pie; Saldo por cobrar y Cobrado este mes suman una mini línea de las últimas 8 semanas.
- **Cobranza semanal**: cuotas esperadas contra cobradas por semana, con una línea del % de cobranza y selector de 4 / 8 / 12 / 16 semanas.
- **Sectores**: una tarjeta por sector (Agropecuario, Comercio y servicios, Gastronomía, Salud, Turismo y hospedaje), en 3 columnas con la última fila a todo el ancho, con monto prestado, saldo por cobrar, candidatos y el conteo por estado.
- **Listas de acción**: *Requieren atención* (comercios en Riesgo y sus motivos), *Candidatos a renovar* (con botón "Llamar" que en la demo solo muestra un teléfono ficticio) y *Próximos pagos (7 días)* (con "Ver todos" si hay más de 6).

### Sector (`/sector/[sector]`)
- Encabezado con 5 KPI del sector (Comercios, Monto prestado, Saldo por cobrar, En Riesgo, Candidatos a renovar).
- Una tarjeta por comercio: estado, subrubro, ventas de 30 días, cobertura, préstamo, próximo pago, % pagado, alertas y, si corresponde, etiqueta de candidato a renovar.
- Filtro por subrubro y orden Alfabético / Mejor a peor / Peor a mejor; ambos viven en la URL.
- `/rubro/[rubro]` redirige a su sector.

### Detalle del comercio (`/comercio/[id]`)
- **Encabezado** con migas, chips de sector, subrubro y corte, el estado con su motivo y las acciones del comercio (Informe IA, Agentes, Descargar PDF).
- **KPI**: ventas a 30, 7 y 90 días con su variación, ticket promedio, cobertura de la cuota y mejor y peor día.
- **Alertas**: caída de ventas, cobertura baja, diferencias de conciliación y pagos atrasados, cada una con su evidencia en números.
- **Renovación**: candidato a renovar, "puede aplicar, no recomendado" (con los motivos) o la fecha en que podrá; la regla es haber pagado al menos 70%.
- **Gráficos con tipos y períodos**: ventas diarias caja / web en barras, líneas o área, con promedio móvil de 7 días y selector de 30 / 60 / 90 días; medios de pago en barra o dona y producto más vendido, cada uno con su propio selector de período; dona de Caja vs Web. Los selectores viven en la URL.
- **Préstamo y pagos**: saldo, próximo pago, fecha estimada de saldo, cuotas pagadas y atrasadas, y la lista de pagos (los 5 más recientes y "Ver todos").
- **Estimaciones**: ventas y cobertura proyectadas a 4 semanas, con banda entre la peor y la mejor semana; siempre rotuladas como estimación.
- **Conciliación**: últimas 4 semanas cerradas, depositado contra esperado por efectivo y tarjetas; lo que todavía no venció va aparte como pendiente.
- **Modo editor**: el botón chico de ícono "Personalizar vista" (a la derecha, bajo el encabezado) permite arrastrar las tarjetas y cambiar su ancho en una grilla de 12 columnas, con teclado (flechas y Mayús + flechas). El diseño se guarda en el navegador (`localStorage`) y "Restablecer" vuelve al predeterminado. Mientras se edita, una barra fija arriba del contenido trae el aviso, un botón de silencio, "Restablecer" y "Listo". Suenan pops suaves (Web Audio, sin archivos) al entrar, soltar una tarjeta y tocar "Listo"; se pueden silenciar y la preferencia se guarda en el navegador (D73). Bajo 720 px las tarjetas se apilan y no se ofrece editar.

### Informe IA
Panel lateral con análisis de **demostración**: reglas escritas a mano, sin IA ni llamadas externas, y siempre rotulado como tal.
- **Por comercio** (detalle): pestaña *Análisis mensual* (titular, puntos sobre ventas, medios, producto, pagos y alertas, y una recomendación; un mes por vez) y pestaña *Proyección* a 60, 90 o 120 días con banda y cobertura proyectada.
- **De la cartera** (Inicio, "Resumen de la cartera"): pestaña *Mensual* (cobranza contra el mismo tramo del mes anterior, sectores que mejoraron o empeoraron, principales riesgos y acciones de hoy con enlace a cada comercio) y pestaña *Proyección* de cobranza a 30, 60 y 90 días con banda.
- Ambos se piden detrás de la interfaz `AnalisisProvider`, pensada para cambiar la demo por la API de Claude (fase 2).

### Agentes y Central de envíos
Simulan el envío automático del informe mensual al cliente. No hay envío real ni programador: el botón "Simular el día de envío" hace como si llegara la fecha.
- **Agentes** (detalle de un comercio): interruptor de envío mensual, día de 1 a 28, canal Email o WhatsApp, destinatario ficticio, "Requiere aprobación antes de enviar" (activado por defecto), vista previa del mensaje y del PDF e historial (Pendiente de aprobación / Enviado simulado).
- **Central de envíos** (Inicio): todos los comercios con su estado del mes, interruptor por comercio, "Activar envío en todos", "Aprobar" por fila o "Aprobar todos", y "Simular envío del mes" para toda la cartera. Comparte configuración e historial con el panel de cada comercio. No repite un mes y canal ya enviados.
- Configuración e historial se guardan en `localStorage`; es solo para la demo, no un registro de envíos.

**Separación de datos (lo que ve el cliente).** El cliente recibe solo lo suyo y solo lo permitido por una lista blanca (`core/informeParaCliente.ts`):
- **Incluye:** ventas del mes y su variación, medios de pago, producto más vendido, pagos realizados, saldo, próxima cuota y fecha estimada de saldo.
- **Nunca incluye:** estado o riesgo, alertas, conciliación, cobertura, renovación, cuotas atrasadas, notas internas ni datos de otros comercios.
- El mensaje y el PDF solo reciben ese tipo, así que no tienen cómo mostrar nada interno. En el envío masivo el servidor arma un informe por comercio, con el contacto de ese comercio; del navegador solo llegan comercio, mes y canal. Los tests lo comprueban con los 16 comercios.

### PDF
Todos se arman en el servidor con `pdfkit` y exigen sesión:
| Ruta | Qué descarga |
|---|---|
| `/informe/[id]/pdf` | Informe del comercio para el prestamista (90 días) |
| `/informe/[id]/analisis/pdf?mes=&dias=` | Análisis mensual y proyección del comercio |
| `/informe/[id]/cliente/pdf?mes=` | Resumen que recibe el cliente (solo la lista blanca) |
| `/informe/cartera/resumen/pdf` | Resumen de la cartera de Inicio |

### Cobros en cripto
La demo simula cobros y pagos de cuotas en USDC/USDT en seis comercios (los de sufijo `-5`, más Moda Isleña y Tours Isla Bonita, D86). En la pantalla de Sector, esos comercios llevan el chip "Acepta cripto". **Es simulado:** no hay billeteras, blockchain ni claves reales, y los hashes son inventados. Las ventas en cripto no se esperan en el banco: la conciliación las compara, aparte, con las transferencias recibidas en la billetera del comercio (`BilleteraProvider`). Para conectarlo en la fase 2 se implementa ese contrato solo del lado del servidor, leyendo una blockchain pública o un procesador de pagos cripto, sin guardar claves privadas.

Antes de usarlo con dinero real, la empresa debe revisar con legal/compliance la regulación aplicable, la conversión a dólares y la contabilidad.

### Datos simulados
32 comercios con escenarios a propósito. Los tres sectores nuevos (D86) traen 4 comercios cada uno: un Estable, uno en Atención, uno en Riesgo y un candidato a renovar. **Turismo y hospedaje** tiene temporada alta de diciembre a abril: sus ventas de diciembre doblan las de septiembre y octubre, y se nota en los gráficos y en la proyección (que, como todas, no modela estacionalidad). Algunos para mirar: **Salón Bella Vista** (caída de ventas de ~40%), **Restaurante** (deposita ~25% menos del efectivo vendido), **Ganadería** (candidato a renovar), y otros con cuotas atrasadas, cobertura baja o préstamo saldado.

### Salud: solo ventas y pagos del comercio
En el sector **Salud** (farmacia, clínica, consultorio, laboratorio, óptica) la app maneja únicamente las **ventas y los pagos del comercio**: cuánto vendió, por qué medio y cómo paga su préstamo. **Nunca** guarda ni muestra datos de pacientes (nombres, diagnósticos, recetas, historiales). Los productos de la demo son líneas de venta del negocio ("Consultas", "Medicamentos sin receta", "Exámenes de la vista"), no registros de personas. Si en la fase 2 se conecta un sistema real de una clínica o farmacia, el contrato de ventas debe seguir entregando solo montos, fechas, medio de pago y la línea de producto.

## Cómo correrla
Requiere Node.js 22.6 o superior.

```bash
npm install
npm run dev        # http://localhost:3000
```

En Windows con PowerShell usa `npm.cmd` en lugar de `npm` (PowerShell puede bloquear `npm.ps1`).

Otros comandos:

```bash
npm test               # tests de la lógica de negocio
npm run typecheck      # TypeScript
npm run build && npm start   # versión de producción
```

No hace falta crear un `.env`: sin él usa datos simulados y las credenciales de demo.

## Credenciales de demo
| Usuario | Clave | Rol | Puede |
|---|---|---|---|
| `analista` | `Analista#Fondeo26` | Analista | Ver todo. No puede aprobar envíos. |
| `supervisor` | `Supervisor#Fondeo26` | Supervisor | Además, "Aprobar y enviar" y "Aprobar todos". |
| `admin` | `Admin#Fondeo26` | Administrador | Todo lo anterior y "Configuración" del menú de perfil (aún "Pronto"). |

Los usuarios están en `src/core/usuariosSemilla.ts` (sin base de datos) y sus claves se guardan solo como hash scrypt (`node:crypto`). El rol viaja en la cookie de sesión firmada y se muestra en la barra lateral. Cinco fallos seguidos por usuario o por IP bloquean cinco minutos; ese conteo es en memoria y en Vercel (serverless) no es confiable (D70). Los permisos se validan en el servidor, no solo en la interfaz: el Analista nunca envía (sus envíos quedan "Pendiente de aprobación" aunque la configuración diga lo contrario) y solo Supervisor y Administrador pueden desactivar "Requiere aprobación" (D71). Solo se puede cambiar el secreto de la cookie con `AUTH_SECRETO` (ver `.env.example`).

## Cómo se conectan las APIs reales
La app solo depende de los contratos de `src/providers/interfaces.ts`: `clientes`, `ventas` (caja y web), `banco`, `pagos` (cuotas cobradas), `billetera` (`BilleteraProvider`, cripto), `fechaCorte`, `analisis` (`AnalisisProvider`) y `envios` (`EnviosProvider`). Hoy los cumple `src/providers/mock`.

1. Crea `src/providers/<nombre>/` con una implementación de cada contrato (por ejemplo ventas de Square, Clover, Stripe o Shopify combinadas detrás de `VentasProvider`, y el banco detrás de `BancoProvider`).
2. Agrega el caso `real` en `src/providers/index.ts`, el único lugar que elige la implementación.
3. Pon `PROVIDERS=real` y las claves en `.env` (nombres sugeridos en `.env.example`). `.env` está en `.gitignore`: nunca subas valores reales.

La lógica de negocio, las pantallas y los PDF no cambian: leen todo a través de `cargarCartera`. Los datos reales deben respetar las convenciones del dominio: dinero en centavos enteros y fechas `YYYY-MM-DD`.

Dos contratos más se cambian igual, y siempre del lado del servidor:
- **Análisis con Claude:** `src/providers/claude/` es el lugar reservado. Debe llamar a la API solo desde el servidor, con la clave en una variable de entorno, validar la salida con el mismo tipo que el análisis de demostración y dejar que los números salgan del núcleo (el modelo solo los explica).
- **Email y WhatsApp:** un `EnviosProvider` real en `src/providers/<nombre>/` que reciba solo el `InformeParaCliente`. El panel, la acción de servidor y los tipos no cambian.

### Qué falta para producción
- **Autenticación real.** El login actual es de demostración (D52, D70): tres usuarios fijos en un archivo, con hash scrypt, roles y un límite de intentos en memoria. Hace falta guardar usuarios y claves en una base (o usar un proveedor de identidad), llevar el conteo de intentos en una base o servicio, y cambiar claves.
- **Base de datos.** Hoy todo se calcula en cada petición a partir de los providers. Para producción conviene guardar las ventas, depósitos y pagos traídos de las APIs (y las alertas históricas) en una base propia, con sincronización programada.
- **Envíos reales.** Email y WhatsApp hoy son simulados, y falta un programador que dispare el día configurado.
- **Configuración e historial de envíos y diseño del detalle en el servidor.** Hoy viven en el `localStorage` del navegador.
- **Análisis con la API de Claude** en lugar de las reglas de demostración.
- Las integraciones reales, con manejo de errores, reintentos y límites de las APIs.

## Más documentación
- [`docs/PLAN.md`](docs/PLAN.md): especificación.
- [`docs/DECISIONES.md`](docs/DECISIONES.md): decisiones D1–D69 y orden de trabajo.
- [`CLAUDE.md`](CLAUDE.md): arquitectura y reglas para trabajar con Claude Code.
