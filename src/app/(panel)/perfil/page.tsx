import { redirect } from 'next/navigation';
import { perfilDe } from '../../../core/perfil.ts';
import { sesionActual } from '../../../ui/sesion/sesionActual.ts';
import { salir } from '../../../ui/sesion/acciones.ts';
import { BandaMarca } from '../../../ui/componentes/BandaMarca.tsx';
import { Migas, migaInicio } from '../../../ui/componentes/Cabecera.tsx';
import { BotonPreferencias } from '../../../ui/componentes/BotonPreferencias.tsx';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Mi perfil · Panel de Fondeo' };

/** "Mi perfil" (D116). No recibe parámetros: siempre muestra a quien firma la cookie. */
export default async function MiPerfil() {
  const sesion = await sesionActual();
  if (sesion === null) redirect('/login');
  const perfil = perfilDe(sesion, Date.now());
  return (
    <main className="pagina pf-pagina">
      <BandaMarca className="pf-banda">
        <Migas items={[migaInicio, { texto: 'Mi perfil' }]} />
        <div className="pf-identidad">
          <span className="pf-avatar" aria-hidden="true">{perfil.iniciales}</span>
          <div className="pf-datos">
            <h1>{perfil.nombre}</h1>
            <p className="pf-usuario"><span className="solo-lectores">Usuario: </span>{perfil.usuario}</p>
            <span className="chip-dato"><span className="solo-lectores">Rol: </span>{perfil.etiquetaRol}</span>
          </div>
        </div>
      </BandaMarca>

      <div className="pf-grilla">
        <section className="pf-tarjeta" aria-labelledby="pf-rol">
          <h2 id="pf-rol">Tu rol</h2>
          <ul className="pf-capacidades">
            {perfil.capacidades.map((c) => (
              <li key={c.texto} data-permitido={c.permitido}>
                <span className="pf-marca" aria-hidden="true">{c.permitido ? '✓' : '✕'}</span>
                {c.texto}
              </li>
            ))}
          </ul>
        </section>

        <section className="pf-tarjeta" aria-labelledby="pf-sesion">
          <h2 id="pf-sesion">Sesión</h2>
          <p>Último ingreso: <strong>{perfil.ultimoIngreso}</strong></p>
          <p className="pf-nota">Dato simulado: la demo no guarda el historial de ingresos.</p>
          <form action={salir}>
            <button type="submit" className="boton pf-boton pf-salir" data-tic="perfil-salir">Cerrar sesión</button>
          </form>
        </section>

        <section className="pf-tarjeta" aria-labelledby="pf-pref">
          <h2 id="pf-pref">Preferencias</h2>
          <p>Tamaño de letra y sonidos, en este navegador.</p>
          <BotonPreferencias />
        </section>

        <section className="pf-tarjeta" aria-labelledby="pf-clave">
          <h2 id="pf-clave">Contraseña</h2>
          <p id="pf-clave-motivo">Disponible al conectar el sistema real.</p>
          <button type="button" className="boton pf-boton pf-bloqueado" disabled aria-describedby="pf-clave-motivo">Cambiar contraseña</button>
        </section>
      </div>
    </main>
  );
}
