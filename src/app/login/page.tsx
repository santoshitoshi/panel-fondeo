import { FormularioLogin } from '../../ui/componentes/FormularioLogin.tsx';
import { ACCESOS_DE_DEMO, USUARIOS_DEMO } from '../../core/usuariosSemilla.ts';
import { ETIQUETA_ROL } from '../../core/permisos.ts';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Ingresar · Panel de Fondeo' };

export default function Login() {
  return (
    <main className="login">
      <section className="tarjeta login-tarjeta">
        <div className="login-marca">
          <span className="icono-nav rubro-inicio login-icono">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 20V10" /><path d="M10 20V4" /><path d="M16 20v-7" /><path d="M22 20H2" />
            </svg>
          </span>
          <h1>Panel de Fondeo</h1>
          <p>Ingresa para ver la cartera</p>
        </div>
        <FormularioLogin />
        <aside className="login-demo" aria-label="Acceso de demostración">
          <strong>Acceso de demostración</strong>
          <ul className="login-demo-lista">
            {ACCESOS_DE_DEMO.map((a) => (
              <li key={a.usuario}>
                {ETIQUETA_ROL[USUARIOS_DEMO.find((u) => u.usuario === a.usuario)?.rol ?? 'analista']}: <code>{a.usuario}</code> · <code>{a.clave}</code>
              </li>
            ))}
          </ul>
        </aside>
      </section>
    </main>
  );
}
