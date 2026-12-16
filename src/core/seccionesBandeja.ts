// Cómo se agrupa la bandeja de aprobación para leerla rápido (D107). Lógica pura: no cambia qué se aprueba ni cómo.

import type { ParteMensaje } from './bandeja.ts';

/** De lo más urgente a lo menos: el orden de la sección "Cobranza" y el color de cada tarjeta. */
const URGENCIA: readonly ParteMensaje[] = ['firme', 'amable', 'recordatorio', 'informe_mensual', 'informe_prestamista'];
const rango = (p: ParteMensaje): number => URGENCIA.indexOf(p);

type ConPartes = { partes: readonly ParteMensaje[] };

/** La parte más urgente del mensaje: la que le da el color. */
export const tipoDeMensaje = (partes: readonly ParteMensaje[]): ParteMensaje => [...partes].sort((a, b) => rango(a) - rango(b))[0]!;

export type IdSeccion = 'cobranza' | 'informes' | 'prestamista';
export type SeccionBandeja<F> = { id: IdSeccion; titulo: string; filas: F[] };

const TITULOS: Record<IdSeccion, string> = { cobranza: 'Cobranza', informes: 'Informes mensuales', prestamista: 'Prestamista' };

const seccionDe = (f: ConPartes): IdSeccion => {
  const tipo = tipoDeMensaje(f.partes);
  return tipo === 'informe_mensual' ? 'informes' : tipo === 'informe_prestamista' ? 'prestamista' : 'cobranza';
};

/** Las secciones con algo pendiente. Un mensaje con aviso de cobranza va en "Cobranza", aunque lleve también el informe. */
export function seccionesDeBandeja<F extends ConPartes>(filas: readonly F[]): SeccionBandeja<F>[] {
  return (['cobranza', 'informes', 'prestamista'] as const).flatMap((id) => {
    // El orden es estable: con la misma urgencia se conserva el que traían (más días de atraso primero).
    const propias = filas.filter((f) => seccionDe(f) === id).sort((a, b) => rango(tipoDeMensaje(a.partes)) - rango(tipoDeMensaje(b.partes)));
    return propias.length === 0 ? [] : [{ id, titulo: TITULOS[id], filas: propias }];
  });
}

/** Lo que dice el filtro "Informe mensual" (D111): primero los que van solos, el mismo número que su sección, y aparte los combinados. */
export function cuentaDeInformes(filas: readonly ConPartes[]): string {
  const conInforme = filas.filter((f) => f.partes.includes('informe_mensual'));
  const solos = conInforme.filter((f) => seccionDe(f) === 'informes').length;
  const conCobranza = conInforme.length - solos;
  return conCobranza === 0 ? String(solos) : `${solos} + ${conCobranza} con cobranza`;
}

export const textoBotonInformes = (n: number): string => (n === 1 ? 'Aprobar el informe' : `Aprobar los ${n} informes`);
