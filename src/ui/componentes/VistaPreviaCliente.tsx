import type { CanalEnvio } from '../../core/envios.ts';
import { formatearCentavos, formatearFechaLarga } from '../../core/formato.ts';
import { textoParaCliente, type InformeParaCliente } from '../../core/informeParaCliente.ts';
import { IconoCanal } from './IconosEnvio.tsx';

type Props = { informe: InformeParaCliente; canal: CanalEnvio; destino: string; contacto: string };

/** Lo que verá el cliente, con la forma del canal. Solo usa campos de `InformeParaCliente` (lista blanca, D63). */
export function VistaPreviaCliente({ informe, canal, destino, contacto }: Props) {
  const { asunto, cuerpo } = textoParaCliente(informe);
  if (canal === 'whatsapp') {
    return (
      <div className="chat" role="img" aria-label={`Vista previa del mensaje de WhatsApp: ${cuerpo}`}>
        <div className="chat-cabeza"><span className="chat-avatar"><IconoCanal canal="whatsapp" /></span><span><strong>Fondeo</strong><small>para {contacto}</small></span></div>
        <div className="chat-fondo">
          <div className="burbuja" aria-hidden="true">
            <p>{cuerpo}</p>
            <span className="burbuja-hora">9:00 a. m. ✓✓</span>
          </div>
        </div>
      </div>
    );
  }
  return (
    <article className="correo" aria-label={`Vista previa del correo de ${informe.etiquetaMes}`}>
      <dl className="correo-cabeza">
        <div><dt>De</dt><dd>Fondeo · informes</dd></div>
        <div><dt>Para</dt><dd>{contacto} &lt;{destino}&gt;</dd></div>
        <div><dt>Asunto</dt><dd className="correo-asunto">{asunto}</dd></div>
      </dl>
      <div className="correo-cuerpo">
        <dl className="correo-datos">
          <div><dt>{informe.parcial ? 'Ventas en lo que va del mes' : 'Ventas del mes'}</dt><dd>{formatearCentavos(informe.ventas.total)}</dd></div>
          <div><dt>Saldo</dt><dd>{formatearCentavos(informe.saldo)}</dd></div>
          <div><dt>Próxima cuota</dt><dd>{informe.proximaCuota === null ? '—' : formatearCentavos(informe.proximaCuota.monto)}<small>{informe.proximaCuota === null ? 'sin cuotas pendientes' : formatearFechaLarga(informe.proximaCuota.fecha)}</small></dd></div>
        </dl>
        <p className="correo-texto">{cuerpo}</p>
      </div>
    </article>
  );
}
