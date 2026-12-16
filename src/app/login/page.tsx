import Image from 'next/image';
import logo from '../../../public/fondos/logo-b2b-fondo-claro.png';
import { FondoGeneral } from '../../ui/componentes/FondoGeneral.tsx';
import { FormularioLogin } from '../../ui/componentes/FormularioLogin.tsx';
import { ACCESOS_DE_DEMO, USUARIOS_DEMO } from '../../core/usuariosSemilla.ts';
import { ETIQUETA_ROL } from '../../core/permisos.ts';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Ingresar · Panel de Fondeo' };

export default function Login() {
  return (
    <main className="login">
      <FondoGeneral />
      <section className="tarjeta login-tarjeta">
        <div className="login-marca">
          <Image src={logo} alt="B2B" className="b2b-logo-login" priority />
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
