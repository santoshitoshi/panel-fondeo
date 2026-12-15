'use client';

import { useActionState, useEffect, useState } from 'react';
import { CLAVE_INGRESO_PENDIENTE } from '../../core/sonido.ts';
import { prepararAudio, sonar } from '../sonido/sonar.ts';
import { ESTADO_LOGIN_INICIAL } from '../../core/login.ts';
import { ingresar } from '../sesion/acciones.ts';

export function FormularioLogin() {
  const [estado, accion, pendiente] = useActionState(ingresar, ESTADO_LOGIN_INICIAL);
  const [visible, setVisible] = useState(false);

  // Clave incorrecta, bloqueo: tono grave. Un ingreso correcto recarga la pantalla, así que suena en el panel (SonidoDeIngreso).
  useEffect(() => {
    if (estado.error === null) return;
    try { window.sessionStorage.removeItem(CLAVE_INGRESO_PENDIENTE); } catch { /* sin almacenamiento */ }
    sonar('error');
  }, [estado]);

  const alEnviar = () => {
    prepararAudio(); // el gesto de enviar deja el audio listo para el sonido que llega después
    try { window.sessionStorage.setItem(CLAVE_INGRESO_PENDIENTE, '1'); } catch { /* sin almacenamiento */ }
  };
  return (
    <form action={accion} onSubmit={alEnviar} className="login-form">
      {estado.error && <p className="login-error" role="alert">{estado.error}</p>}
      <label className="campo">
        <span>Usuario</span>
        <input name="usuario" type="text" defaultValue={estado.usuario} autoComplete="username" autoCapitalize="none" spellCheck={false} required autoFocus />
      </label>
      <label className="campo">
        <span>Contraseña</span>
        <span className="campo-clave">
          <input name="clave" type={visible ? 'text' : 'password'} autoComplete="current-password" required />
          <button type="button" className="ver-clave" onClick={() => setVisible((v) => !v)} aria-pressed={visible} aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />
              {visible && <path d="M4 4l16 16" />}
            </svg>
          </button>
        </span>
      </label>
      <button type="submit" className="boton boton-primario login-enviar" disabled={pendiente}>
        {pendiente ? 'Ingresando…' : 'Ingresar'}
      </button>
    </form>
  );
}
