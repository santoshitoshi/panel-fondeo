import { carteraDeLaPeticion } from '../../../ui/datos/carteraDeLaPeticion.ts';
import { destinatariosDe, redaccion } from '../../../ui/datos/cargarCartera.ts';
import { sesionActual } from '../../../ui/sesion/sesionActual.ts';
import { ChipTexto, IconoAgentes, Migas, migaInicio } from '../../../ui/componentes/Cabecera.tsx';
import { BandaMarca } from '../../../ui/componentes/BandaMarca.tsx';
import { PanelAgentes } from '../../../ui/componentes/PanelAgentes.tsx';
import { SelectorFecha } from '../../../ui/componentes/SelectorFecha.tsx';
import type { ComercioEnvio, Contacto } from '../../../core/centralEnvios.ts';
import { mesParaEnviar } from '../../../core/informeParaCliente.ts';
import { momentoDeFecha } from '../../../core/cobranza.ts';
import { puede } from '../../../core/permisos.ts';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function Agentes() {
  const sesion = await sesionActual();
  if (sesion === null) redirect('/login');
  const { clientes, fechaCorte, fechasHabilitadas } = await carteraDeLaPeticion();
  const comercios: ComercioEnvio[] = clientes.map((c) => ({ clienteId: c.clienteId, nombre: c.nombre, mes: mesParaEnviar(c.meses) }));
  const destinatarios = await destinatariosDe(comercios.map((c) => c.clienteId));
  const contactos: Record<string, Contacto> = Object.fromEntries(Object.entries(destinatarios).map(([id, d]) => [id, { email: d.email, whatsapp: d.whatsapp }]));
  return (
    <main className="pagina pagina-agentes">
      <BandaMarca className="mb-pila">
        <Migas items={[migaInicio, { texto: 'Agentes', icono: <IconoAgentes /> }]} />
        <h1>Agentes</h1>
        <div className="chips-cabecera">
          <ChipTexto>Todo simulado: no se envía nada real</ChipTexto>
          <SelectorFecha fecha={fechaCorte} desde={fechasHabilitadas.desde} hasta={fechasHabilitadas.hasta} />
        </div>
      </BandaMarca>
      <PanelAgentes fecha={fechaCorte} momento={momentoDeFecha(fechaCorte, fechasHabilitadas.hasta)} comercios={comercios} contactos={contactos} puedeAprobar={puede(sesion.rol, 'aprobar_envios')} aprobacionObligatoria={redaccion().activa()} persona={{ usuario: sesion.usuario, rol: sesion.rol }} />
    </main>
  );
}
