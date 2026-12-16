// Nombre de la sección actual para la barra superior de celular (D130). Función pura.
import type { Sector } from '../domain/types.ts';
import { esSector, etiquetaSector } from './sectores.ts';

const FIJAS: Readonly<Record<string, string>> = { '/': 'Inicio', '/agentes': 'Agentes', '/perfil': 'Mi perfil' };

export function tituloDeSeccion(ruta: string, sectorDeComercio: Readonly<Record<string, Sector>>): string {
  const [, seccion, clave = ''] = ruta.split('/');
  const sector = seccion === 'sector' ? clave : seccion === 'comercio' ? sectorDeComercio[decodeURIComponent(clave)] : undefined;
  return FIJAS[ruta] ?? (esSector(sector) ? etiquetaSector(sector) : 'Panel de Fondeo');
}
