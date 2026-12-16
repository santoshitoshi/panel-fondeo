# Panel de Fondeo — instrucciones para Claude Code

Demo funcional de un panel de salud financiera y conciliación para una empresa de fondeo de pequeños negocios (32 comercios simulados, 5 sectores).
Especificación: `docs/PLAN.md`. Historial de decisiones (D1–D136): `docs/DECISIONES.md`. Leer ambas antes de un cambio grande.

## Estado (2026-12-16)
Demo terminada y revisada de punta a punta (D122). Sigue la fase 2: autenticación real, base de datos, integraciones y envíos reales (README, "Qué falta para producción"). Las capturas del README están en `docs/capturas/` (WebP; escritorio a 1500 px, celular a 390 x 844); si cambia una pantalla principal, hay que rehacer la suya.

## Arquitectura
- `src/domain/` — modelo de dominio (`types.ts`) y helpers de fechas. Dinero en centavos enteros, fechas 'YYYY-MM-DD'.
- `src/providers/interfaces.ts` — contratos de las fuentes externas (clientes, ventas, banco, pagos, `fechaCorte`).
- `src/providers/mock/` — datos simulados determinísticos con escenarios a propósito (ver PLAN). Los 4 comercios originales no deben cambiar (`originales.test.ts`).
- `src/providers/index.ts` — único lugar que elige mock o real (variable `PROVIDERS`).
- `src/core/` — lógica de negocio pura, sin I/O: métricas, alertas, conciliación, préstamo, renovación, proyección (con temporada por sector, `estacionalidad.ts`, D134), rubros y sectores (`sectores.ts`), período, gráfico, menú, pantalla de Sector (`pantallaSector.ts`, D97), formato es-PR, informe, sesión de demo (`sesion.ts`), diseño del detalle (`disenio.ts`), preferencias y sonidos (`preferencias.ts`, `sonido.ts`, D78; tap frente a scroll en `toque.ts`, D136), origen de la navegación (`origen.ts`, D109) y secciones de la bandeja (`seccionesBandeja.ts`, D107).
- `src/providers/interfaces.ts` también define `BilleteraProvider` (D84: transferencias cripto simuladas por comercio; conciliación cripto aparte del banco) y `AnalisisProvider` (D62): hoy el análisis de demostración con reglas (`core/analisisDemo.ts`); `providers/claude/` llama a la API de Claude, solo del lado del servidor y apagado por defecto (D121, `PROVIDERS=claude`): los hechos los arma el código y Claude solo llena huecos de cortesía sin recibir datos (D128), que `core/redaccion.ts` revisa (sin cifras, fechas ni hechos), `providers/almacen.ts` guarda lo redactado y lo aprobado (`core/textoAprobado.ts`, `ui/datos/congelarTexto.ts`; en Vercel escribe en la carpeta temporal, `providers/directorioDatos.ts`). Los mensajes de los agentes usan `RedaccionProvider` (D125, `core/redaccionMensajes.ts`): plantillas, o las mismas plantillas con los huecos de Claude; cada línea lleva su origen (`core/textoAprobado.ts`); con IA la aprobación a clientes es obligatoria (D126, `ui/envios/enviar.ts`). La llamada a la API está en `providers/claude/pedirRedaccion.ts`. Los tests no usan la red (`scripts/sin-red.mjs`): se inyecta `fetch`.
- `src/core/informeParaCliente.ts` — lo único que ve el cliente (lista blanca, D63): nada de estado, alertas, conciliación, cobertura, renovación ni notas internas. `EnviosProvider` (interfaces.ts) es el contrato de envío; hoy simulado (`providers/mock/envios.ts`); `core/centralEnvios.ts` (D68) arma un informe por comercio con esa lista blanca para el envío masivo; email/WhatsApp reales, solo del lado del servidor (fase 2).
- `src/ui/datos/cargarCartera.ts` — único lugar de la UI que llama a `crearProviders()` (también para el análisis, `analizarMes`). Corre en el servidor (D24). `carteraDeLaPeticion.ts` la cachea por petición.
- Celular, hasta 820 px (D130): `NavegacionMovil` (barra superior y menú deslizante con la misma `BarraLateral`; nombre de sección en `core/navegacion.ts`). Los estilos van en la sección "Celular" al final de `globals.css` (prefijos `nm-`, `mv-`).
- `src/ui/componentes/` — componentes React. Solo `ListaPagos`, `BotonLlamar` y `ProximosPagos` (Inicio, D64–D65), `MenuPerfil`, `PanelPreferencias` (D78), `FormularioLogin`, `SelectorPeriodo`, `ComerciosDeSector` (barra y búsqueda de la pantalla de Sector, D97), `DisenioDetalle` (encabezado y editor de diseño del detalle, D59–D61; lógica pura en `core/disenio.ts`), `InformeIA` (panel lateral de análisis y proyecciones, D62), `EnvioMensual` (panel del botón "Agentes": envío mensual simulado, D63; marco compartido en `PanelLateral`), `ResumenCarteraPanel` y `CentralEnvios` (los botones "Informe IA" y "Agentes" de la portada de Inicio, D68) y el gráfico necesitan cliente; reciben datos planos. No es la lista completa de componentes de cliente (`'use client'`).
- Aspecto compartido: `TarjetaKpi` (D100), `BandaMarca` (D103), `BarraLateral` con `BarraFlotante` (D102) y `FondoGeneral` (D112–D115); las clases CSS nuevas llevan prefijo propio y antes se buscan en `globals.css` (D76). `scripts/generar-imagenes.mjs` regenera las imágenes desde los originales de `public/fondos`.
- Sección Agentes (D87): `core/agentes.ts` (catálogo, configuración, `proximaEjecucion`), `core/cobranzaPreventiva.ts` y `core/avisoParaCliente.ts` (cobranza y su lista blanca propia, `AvisoDeCobranzaParaCliente`), `core/informePrestamista.ts`, `core/resumenDiario.ts` (reusa `accionesDeHoy`), `core/mensajesDelDia.ts` (un mensaje por cliente y día), `core/bandeja.ts`, `core/resolucionBandeja.ts` (bandeja única) y `core/filtrosBandeja.ts` (filtros y recorte, D89), `core/actividad.ts` (registro único), `core/almacenAgentes.ts` y `core/ejecucionAgentes.ts` (almacén local y "Simular ahora"), `core/pedidoMensaje.ts` (lo único que el navegador manda al aprobar). Del lado del servidor: `ui/agentes/ejecutar.ts` (lógica con dependencias inyectadas) y `ui/agentes/acciones.ts` (acciones de servidor; el rol sale de la cookie firmada). UI: `PanelAgentes`, `TarjetaAgente`, `ConfiguracionAgente`, `TarjetaBandeja` (pestañas, D89), `ConfirmarAprobacion` (aprobación en lote, D90), `BandejaAgentes`, `ActividadAgentes`, `VistaPreviaCorreo`, `MensajeDeBandeja` ("Ver mensaje", D88), `VacioAgentes`, `IconoAgente`; `CentralEnvios` ya no aprueba, enlaza a la bandeja. `ResumenCarteraVista` es el resumen de la cartera que comparten "Informe IA" y el agente del prestamista.
- Fecha de los datos (D83): `core/fechaDatos.ts` (rango, parseo de `?fecha=`, calendario), `SelectorFecha` (chip "Datos al …"), `BandaFecha`, `Enlace`/`useConFecha` (todo enlace interno conserva `?fecha`). El proxy la pasa por el encabezado `x-fecha-datos`; `Providers.primerDia()` marca el primer día con datos.
- `src/ui/pdf/informePdf.ts` — PDF del informe con `pdfkit`, armado en el servidor (D41). `next.config.mjs` lo marca como paquete externo.
- `next.config.mjs` redirige las rutas de los sectores viejos a `comercio-y-servicios` (D98).
- `src/app/` — Next.js 16 App Router. Páginas como componentes de servidor; formato solo vía `core/formato.ts`.
  - Rutas: `/login`, y en el grupo `(panel)`: `/` (Inicio con totales y sectores), `/perfil` (Mi perfil, D116: `core/perfil.ts` y `capacidadesDe` en `core/permisos.ts`), `/sector/[sector]`, `/comercio/[id]`; `/rubro/[rubro]` redirige a su sector; `/informe/[id]/pdf` descarga el PDF; `/informe/[id]/analisis/pdf?mes=&dias=` descarga el PDF del análisis (D62); `/informe/[id]/cliente/pdf?mes=` descarga el resumen que recibe el cliente (D63); `/informe/cartera/resumen/pdf` descarga el resumen de la cartera de Inicio (D68); `/agentes` es la sección de los cuatro agentes con su bandeja y su actividad (D87).
- `src/proxy.ts` — en Next 16 el *middleware* se llama *proxy*. Redirige a `/login` toda ruta sin sesión válida.
- Login de DEMO (D52, D70): `analista` / `supervisor` / `admin` (Supervisor y Administrador aprueban; el Analista solo prepara; usuarios en `core/usuariosSemilla.ts`, claves con hash scrypt, roles en `core/permisos.ts`, límite de intentos en memoria en `core/intentos.ts`), cookie `httpOnly` firmada con HMAC que lleva el rol; en producción exige `AUTH_SECRETO` (D129: sin él, 503). Los permisos se validan en el servidor. **No es autenticación real** (fase 2).
- La lógica de negocio va en módulos puros y se prueba con tests.

## Reglas
- Test primero: escribir el test que falla, después el código.
- La UI y la lógica NUNCA importan `providers/mock` directamente.
- No usar `any`. No usar float para dinero.
- No inventar APIs reales ni agregar claves. Las integraciones reales son fase 2. Nunca subir `.env` ni valores reales.
- Textos de la app y del PDF en español de Puerto Rico, tuteo (D53), formato es-PR.
- Next.js 16 tiene cambios incompatibles: ante la duda leer `node_modules/next/dist/docs/` antes de escribir código (ver `AGENTS.md`, local y fuera de git).
- Commits chicos, uno por unidad verificable.
- El repositorio es público (D131): sin datos personales, rutas locales ni correos reales en archivos ni commits.
- Nunca detengas procesos que no iniciaste en esta sesión; si un puerto está ocupado, usá otro.

## Comandos
En Windows/PowerShell usar `npm.cmd` (PowerShell puede bloquear `npm.ps1`); en bash/macOS/Linux, `npm`.
- Tests: `npm.cmd test` (Node 26.x, D133; `node --test` con strip-types, sin dependencias de test)
- Tipos: `npm.cmd run typecheck`
- App: `npm.cmd run dev` (desarrollo), `npm.cmd run build` y `npm.cmd start`. Next.js + React (D24, D26).
- Dependencias: `next`, `react`, `react-dom`, `pdfkit` (D41), `react-grid-layout` (D59); dev: `typescript`, `@types/*` (D16).
- Decisiones: `docs/DECISIONES.md`. Registrar ahí cada decisión nueva.
