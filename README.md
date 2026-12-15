# Panel de Fondeo (demo)

Panel de salud financiera y conciliación para una empresa que financia pequeños negocios.
Todos los datos son **simulados** (16 comercios ficticios); no hay claves ni datos reales.

## Qué problema resuelve
Quien fondea a un pequeño negocio cobra en cuotas semanales y necesita saber, sin llamar al cliente,
si va a poder pagar. Hoy esa información está repartida entre la caja, la tienda web, el banco y
el sistema de cobranza. Este panel la junta y responde:

- ¿Las ventas del comercio están sanas o cayeron?
- ¿Alcanzan para cubrir la cuota semanal?
- ¿Lo vendido en efectivo y tarjeta llega al banco? ¿Falta dinero en los depósitos?
- ¿Va al día con las cuotas? ¿Cuándo saldará? ¿Puede volver a aplicar?

Cada comercio recibe un estado: **Riesgo**, **Atención** o **Estable**, con la evidencia de cada alerta.

## Pantallas principales
- **Login** (`/login`): acceso de demostración.
- **Inicio** (`/`): tarjeta de totales desplegable (Riesgo / Atención / Estable) y una tarjeta por sector (Agropecuario, Gastronomía, Servicios).
- **Sector** (`/sector/[sector]`): comercios del sector, filtro por subrubro y orden alfabético o de mejor a peor.
- **Detalle del comercio** (`/comercio/[id]`): KPI de ventas y cobertura, alertas, renovación, gráfico de ventas caja/web con promedio móvil (30/60/90 días), medios de pago, producto más vendido, préstamo y pagos, estimaciones a 4 semanas y conciliación semanal.
- **Informe PDF** (`/informe/[id]/pdf`): el botón "Descargar PDF" del detalle genera el informe para el prestamista en el servidor.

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
| Usuario | Clave |
|---|---|
| `analista` | `demo123` |

Se pueden cambiar con `AUTH_USUARIO`, `AUTH_CLAVE` y `AUTH_SECRETO` (ver `.env.example`).
Los comercios con casos para mirar: **Salón Bella Vista** (caída de ventas de ~40%), **Restaurante** (deposita ~25% menos del efectivo vendido), **Ganadería** (candidato a renovar).

## Cómo se conectan las APIs reales
La app solo depende de los contratos de `src/providers/interfaces.ts`: `clientes`, `ventas` (caja y web), `banco`, `pagos` (cuotas cobradas) y `fechaCorte`. Hoy los cumple `src/providers/mock`.

1. Crea `src/providers/<nombre>/` con una implementación de cada contrato (por ejemplo ventas de Square, Clover, Stripe o Shopify combinadas detrás de `VentasProvider`, y el banco detrás de `BancoProvider`).
2. Agrega el caso `real` en `src/providers/index.ts`, el único lugar que elige la implementación.
3. Pon `PROVIDERS=real` y las claves en `.env` (nombres sugeridos en `.env.example`). `.env` está en `.gitignore`: nunca subas valores reales.

La lógica de negocio, las pantallas y el PDF no cambian: leen todo a través de `cargarCartera`. Los datos reales deben respetar las convenciones del dominio: dinero en centavos enteros y fechas `YYYY-MM-DD`.

### Qué falta para producción
- **Autenticación real.** El login actual es de demostración (D52): un único usuario con la clave en el entorno, sin hash, sin límite de intentos ni roles. Hace falta usuarios, hash de claves o un proveedor de identidad, y permisos por rol.
- **Base de datos.** Hoy todo se calcula en cada petición a partir de los providers. Para producción conviene guardar las ventas, depósitos y pagos traídos de las APIs (y las alertas históricas) en una base propia, con sincronización programada.
- Las integraciones reales, con manejo de errores, reintentos y límites de las APIs.

## Más documentación
- [`docs/PLAN.md`](docs/PLAN.md): especificación.
- [`docs/DECISIONES.md`](docs/DECISIONES.md): decisiones D1–D56 y orden de trabajo.
- [`CLAUDE.md`](CLAUDE.md): arquitectura y reglas para trabajar con Claude Code.
