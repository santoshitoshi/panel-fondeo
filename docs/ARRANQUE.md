> **Documento histórico.** Es la guía inicial del arranque del proyecto. El estado actual está en `README.md` y `CLAUDE.md`; las decisiones, en `docs/DECISIONES.md`.

# Arranque con Claude Code + pstack

## 0. Requisitos
- Node.js 22.6 o superior (`node --version`)
- Claude Code actualizado
- Git y una cuenta de GitHub (repo **privado** al principio)

## 1. Crear el repo
```bash
cd panel-fondeo
git init
git add .
git commit -m "chore: esqueleto con contratos, mocks y especificación"
npm test          # deben pasar 4 tests de los mocks
```
Crear el repo privado en GitHub y hacer push (`gh repo create panel-fondeo --private --source=. --push`).

## 2. Instalar pstack en Claude Code
Abrir Claude Code dentro de la carpeta (`claude`) y correr:
```text
/plugin marketplace add michael-denyer/pstack-claude
/plugin install pstack@pstack-claude
```
Alternativa: el port oficial que publica Cursor:
```text
/plugin marketplace add cursor/plugins
/plugin install pstack@cursor-plugins
```
Verificar con `/skills` que aparecen las skills de pstack.
Es un plugin de terceros: conviene mirar su repo antes de instalarlo.

El router es `/pstack:poteto-mode` (en Claude Code los comandos llevan el prefijo del plugin).
Si no sabés qué skill usar, empezá cada etapa con `/pstack:poteto-mode` y tu objetivo.
Los nombres de skills de abajo salen del mapa de pstack; si alguno no aparece en `/skills`, poteto-mode elige el equivalente.

---

## 3. Prompts por etapa
Copiá y pegá cada uno cuando termines el anterior. Una etapa = una o varias sesiones = commits chicos.

### Etapa 1 · PLAN — entender antes de tocar
```text
/pstack:poteto-mode
Leé CLAUDE.md, docs/PLAN.md y todo src/. Explicame con tus palabras cómo está armado
el proyecto, qué contratos hay, qué escenarios traen los mocks y qué falta construir.
Después proponé el orden de trabajo en unidades chicas que se puedan verificar una por una
(sequence-verifiable-units). Registrá cada decisión (show-me-your-work) en docs/DECISIONES.md.
No escribas código todavía.
```

### Etapa 2 · DESIGN — la forma del código
```text
Usá architect. Diseñá primero los TIPOS y las firmas (sin implementación) de:
- src/core/metricas.ts   (ventas por período, ticket promedio, mezcla de medios, cobertura de cuota)
- src/core/alertas.ts    (reglas de docs/PLAN.md, cada alerta con su explicación numérica)
- src/core/conciliacion.ts (esperado vs depositado por semana)
- src/core/informe.ts    (modelo de datos del informe, sin formato visual)
Todo puro, sin I/O, recibiendo datos ya obtenidos de los providers.
Proponé también el stack de la UI (mi preferencia: Next.js + Tailwind + una librería de gráficos liviana)
y cómo la UI obtiene datos sólo a través de crearProviders().
Después usá interrogate para que ataquen el diseño y corregí lo que encuentren.
```

### Etapa 3 · BUILD — test primero
Una unidad por vez, en este orden:
```text
Usá tdd. Implementá src/core/metricas.ts: primero los tests que fallan
(usando los providers mock y casos armados a mano), después el código mínimo para que pasen.
Respetá typescript-best-practices. Al terminar, deslop sobre el diff y commit.
```
Repetir el mismo prompt para `alertas.ts` → `conciliacion.ts` → `informe.ts`.
Los tests de alertas y conciliación TIENEN que comprobar los escenarios de la tabla de docs/PLAN.md
(c-salon con alerta de caída, c-restaurante con diferencia, lavadero y ganadería sin alertas).

Después la UI:
```text
Usá tdd donde aplique. Construí la UI según docs/PLAN.md: Cartera → Detalle de cliente → Conciliación → Informe (PDF).
La UI solo usa src/core y crearProviders(). Nada de lógica de negocio en componentes.
```

### Etapa 4 · TEST — probarlo en la app real
```text
Usá create-verification-skill para crear una verificación de punta a punta:
levantar la app, abrir la cartera, comprobar que c-salon y c-restaurante aparecen en riesgo,
abrir cada detalle, generar el informe PDF. Después corré blast-radius sobre los cambios
y thermo-nuclear-code-quality-review. Arreglá causas de raíz (fix-root-causes), no síntomas.
```

### Etapa 5 · DEPLOY — PR y publicación
```text
Usá make-pr-easy-to-review para armar el PR de la v1 con descripción, capturas y cómo probarla.
Después babysit hasta que pase CI (fix-ci si falla).
```
pstack no cubre el despliegue: publicá la demo en Vercel (u otro) con `PROVIDERS=mock`.

---

## 4. Antes de mostrarla
- [ ] `npm test` en verde
- [ ] Los 4 escenarios se ven en la UI
- [ ] El informe PDF se genera
- [ ] README con capturas y un párrafo de "cómo se conectan las APIs reales"
- [ ] Sin claves ni datos reales en el historial de git (revisar antes de hacer público el repo)

## 5. Fase 2 — conectar APIs reales
Ver la sección final de docs/PLAN.md. Por cada API: nueva carpeta en `src/providers/`,
mismo contrato, mismos tests, un caso nuevo en `crearProviders()`.
