// Estado del formulario de login (D79). Lo que vuelve al navegador tras un intento fallido: el mensaje y el usuario escrito, nunca la clave.

export interface EstadoLogin {
  error: string | null;
  /** Lo que se escribió en "Usuario": el formulario lo conserva tras un error (solo se limpia la contraseña). */
  usuario: string;
}

export const ESTADO_LOGIN_INICIAL: EstadoLogin = { error: null, usuario: '' };

const LARGO_MAXIMO_USUARIO = 64;

export function estadoConError(usuario: string, error: string): EstadoLogin {
  return { error, usuario: usuario.slice(0, LARGO_MAXIMO_USUARIO) };
}
