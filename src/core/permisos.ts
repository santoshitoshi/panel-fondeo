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

export type DecisionDeEnvio = 'enviar' | 'pendiente' | 'rechazar';

/**
 * Qué hace el servidor cuando le piden un envío (D70, D71). Decide por el rol de la sesión, no por la opción "requiere aprobación" que
 * mande el navegador: quien no puede aprobar nunca envía. Si el pedido era una aprobación se rechaza; si era un envío directo (el "día de
 * envío" simulado) no se envía y el resultado queda "Pendiente de aprobación".
 */
export function decidirEnvio(rol: Rol | null | undefined, esAprobacion: boolean): DecisionDeEnvio {
  if (puede(rol, 'aprobar_envios')) return 'enviar';
  return esAprobacion ? 'rechazar' : 'pendiente';
}
