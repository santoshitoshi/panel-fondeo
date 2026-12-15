// Roles y permisos de la demo (D70). Módulo puro: lo usan el proxy, el servidor y la interfaz.
// La interfaz solo refleja estos permisos; la validación que cuenta es la del servidor.

export const ROLES = ['analista', 'supervisor', 'administrador'] as const;
export type Rol = (typeof ROLES)[number];

export const ETIQUETA_ROL: Record<Rol, string> = { analista: 'Analista', supervisor: 'Supervisor', administrador: 'Administrador' };

export type Permiso = 'aprobar_envios' | 'configuracion';

const PERMISOS: Record<Permiso, readonly Rol[]> = {
  aprobar_envios: ['supervisor', 'administrador'],
  configuracion: ['administrador'],
};

const MOTIVO: Record<Permiso, string> = {
  aprobar_envios: 'Solo un Supervisor o un Administrador puede aprobar envíos.',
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
