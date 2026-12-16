// Nombres inventados de los usuarios de la demo (D116, D118). Módulo aparte de la semilla: lo usan componentes de cliente, y los hashes de las
// claves no deben viajar al navegador.
export const NOMBRES_DEMO = { analista: 'Alex Rivera', supervisor: 'Sam Colón', admin: 'Cris Ortiz' } as const;

/** El nombre de la persona. Un usuario sin nombre (un registro viejo del navegador) se muestra tal cual. */
export const nombreDe = (usuario: string): string => (NOMBRES_DEMO as Record<string, string>)[usuario] ?? usuario;

export const primerNombreDe = (usuario: string): string => nombreDe(usuario).split(' ')[0]!;
