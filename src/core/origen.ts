// De dónde se llegó al detalle de un comercio (D109), para poder volver. Va en la URL (?desde=), así sobrevive a una recarga. Lógica pura.

const AGENTES = 'agentes';

export const hrefComercioDesdeAgentes = (clienteId: string): string => `/comercio/${clienteId}?desde=${AGENTES}`;

export const vieneDeAgentes = (valor: unknown): boolean => valor === AGENTES;

/** Los selectores de una pantalla enlazan con "?…", sin ruta: ahí se conserva el origen. Un enlace a otra pantalla no lo arrastra. */
export const conOrigen = (href: string, origen: string | null): string => (href.startsWith('?') && vieneDeAgentes(origen) ? `${href}&desde=${AGENTES}` : href);
