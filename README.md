# Panel de Fondeo (demo)

Panel de salud financiera y conciliación para una empresa que financia pequeños negocios.
Junta ventas de caja y web, calcula métricas y cobertura de cuota, detecta alertas,
concilia ventas contra depósitos y arma el informe para el prestamista.

**Estado:** esqueleto. Contratos, datos simulados y especificación listos; la lógica y la UI se construyen con Claude Code + pstack.

- Especificación: [`docs/PLAN.md`](docs/PLAN.md)
- Cómo arrancar y prompts por etapa: [`docs/ARRANQUE.md`](docs/ARRANQUE.md)

## Datos simulados → APIs reales
Toda la app depende de las interfaces en `src/providers/interfaces.ts`.
Hoy las cumple `src/providers/mock`; conectar una API real es agregar otra implementación
del mismo contrato y elegirla con `PROVIDERS` en `.env`.

```bash
npm test   # Node >= 22.6
```
