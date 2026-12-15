import { FormularioLogin } from '../../ui/componentes/FormularioLogin.tsx';
import { configuracionDeAcceso } from '../../core/sesion.ts';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Ingresar · Panel de Fondeo' };

export default function Login() {
  const { usuario, clave } = configuracionDeAcceso(process.env);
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
          <p>Ingresá para ver la cartera</p>
        </div>
        <FormularioLogin />
        <aside className="login-demo" aria-label="Acceso de demostración">
          <strong>Acceso de demostración</strong>
          <span>Usuario: <code>{usuario}</code> · Contraseña: <code>{clave}</code></span>
        </aside>
      </section>
    </main>
  );
}
