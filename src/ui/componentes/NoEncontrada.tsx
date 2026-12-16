import { Suspense } from 'react';
import { Enlace } from './Enlace.tsx';

/** "No encontrado" (D119), para un comercio o sector que no existe y para cualquier dirección mal escrita. */
export function NoEncontrada() {
  return (
    <main className="pagina">
      <div className="sx-vacio">
        <h1>No encontramos esta página</h1>
        <p>Puede que la dirección esté mal escrita o que el comercio no exista.</p>
        {/* Enlace lee la URL: sin Suspense, la página estática de "no encontrado" no compila. */}
        <Suspense><Enlace href="/" className="boton">Ir a Inicio</Enlace></Suspense>
      </div>
    </main>
  );
}
