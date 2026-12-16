// Roles y permisos de la demo (D70). Módulo puro: lo usan el proxy, el servidor y la interfaz.
// La interfaz solo refleja estos permisos; la validación que cuenta es la del servidor.

export const ROLES = ['analista', 'supervisor', 'administrador'] as const;
export type Rol = (typeof ROLES)[number];

export const ETIQUETA_ROL: Record<Rol, string> = { analista: 'Analista', supervisor: 'Supervisor', administrador: 'Administrador' };

export type Permiso = 'aprobar_envios' | 'desactivar_aprobacion' | 'configuracion';

const PERMISOS: Record<Permiso, readonly Rol[]> = {
  aprobar_envios: ['supervisor', 'administrador'],
  desactivar_aprobacion: ['supervisor', 'administrador'],
  configuracion: ['administrador'],
};

const MOTIVO: Record<Permiso, string> = {
  aprobar_envios: 'Solo un Supervisor o un Administrador puede aprobar envíos.',
  desactivar_aprobacion: 'Solo un Supervisor o un Administrador puede desactivar la aprobación: tus envíos siempre quedan pendientes de aprobación.',
  configuracion: 'Solo un Administrador puede entrar a Configuración.',
};

export function esRol(valor: unknown): valor is Rol {
  return typeof valor === 'string' && (ROLES as readonly string[]).includes(valor);
}

export function puede(rol: Rol | null | undefined, permiso: Permiso): boolean {
  return rol != null && PERMISOS[permiso].includes(rol);
}

export function motivoSinPermiso(permiso: Permiso): string {
  return MOTIVO[permiso];
}

export interface Capacidad {
  /** null: es de todos los roles (ningún permiso la limita). */
  permiso: Permiso | null;
  permitido: boolean;
  texto: string;
}

const PARA_TODOS = ['Ves toda la cartera y descargas los informes en PDF.', 'Preparas mensajes y simulas los agentes.'];

const quienes = (permiso: Permiso): string => PERMISOS[permiso].map((r) => `un ${ETIQUETA_ROL[r]}`).join(' o ');

// Un permiso nuevo obliga a decidir su texto. null = todavía no tiene pantalla, así que "Mi perfil" no lo promete.
const TEXTO_CAPACIDAD: Record<Permiso, { si: string; no: string } | null> = {
  aprobar_envios: {
    si: 'Apruebas o rechazas los envíos a clientes y al prestamista.',
    no: `No puedes aprobar envíos: eso lo hace ${quienes('aprobar_envios')}.`,
  },
  desactivar_aprobacion: {
    si: 'Puedes desactivar "Requiere aprobación" en los envíos.',
    no: 'No puedes desactivar "Requiere aprobación": lo que preparas queda pendiente.',
  },
  configuracion: null,
};

/** Lo que "Mi perfil" dice de un rol (D116): sale de los mismos `PERMISOS` que valida el servidor. */
export function capacidadesDe(rol: Rol): Capacidad[] {
  const propias = (Object.keys(TEXTO_CAPACIDAD) as Permiso[]).flatMap((permiso) => {
    const texto = TEXTO_CAPACIDAD[permiso];
    if (texto === null) return [];
    const permitido = puede(rol, permiso);
    return [{ permiso, permitido, texto: permitido ? texto.si : texto.no }];
  });
  return [...PARA_TODOS.map((texto) => ({ permiso: null, permitido: true, texto })), ...propias];
}

export type DecisionDeEnvio = 'enviar' | 'pendiente' | 'rechazar';

/**
 * Qué hace el servidor cuando le piden un envío (D70, D71). Decide por el rol de la sesión, no por la opción "requiere aprobación" que
 * mande el navegador: quien no puede aprobar nunca envía. Si el pedido era una aprobación se rechaza; si era un envío directo (el "día de
 * envío" simulado) no se envía y el resultado queda "Pendiente de aprobación".
 */
export const APROBACION_OBLIGATORIA = 'Los mensajes a clientes los redacta la IA: la aprobación es obligatoria.';

export function decidirEnvio(rol: Rol | null | undefined, esAprobacion: boolean, aprobacionObligatoria = false): DecisionDeEnvio {
  // Con textos redactados por IA nada sale sin una aprobación, sea cual sea el rol (D126).
  if (puede(rol, 'aprobar_envios')) return aprobacionObligatoria && !esAprobacion ? 'pendiente' : 'enviar';
  return esAprobacion ? 'rechazar' : 'pendiente';
}
