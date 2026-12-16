import { Enlace } from './Enlace.tsx';
import type { ReactNode } from 'react';
import type { FilaCartera } from '../../core/cartera.ts';
import { estadoCobertura } from '../../core/alertas.ts';
import {
  etiquetaEstado, etiquetaRubro, etiquetaTipoAlerta, formatearCentavos, formatearCobertura, formatearFechaLarga, formatearPorcentaje, formatearVariacion,
} from '../../core/formato.ts';
import { IconoEstado } from './EstadoEtiqueta.tsx';
import { Trazos } from './Casilla.tsx';
import { Tendencia } from './Tendencia.tsx';

const ICONOS = {
  ventas: <Trazos><path d="M5 20V11M12 20V5M19 20v-6" /></Trazos>,
  cobertura: <Trazos><path d="M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6z" /></Trazos>,
  prestamo: <Trazos><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /></Trazos>,
  pago: <Trazos><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></Trazos>,
} as const;

const Telefono = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 4.5 5.5a2 2 0 0 1 2-2z" />
  </svg>
);

/** Chip chico para los comercios que cobran en cripto (D86): azul pizarra, el mismo color de Cripto en Medios de pago. */
function ChipAceptaCripto() {
  return (
    <span className="s6-acepta-cripto">
      <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="9" /><path d="M14.6 9.6c-.4-.9-1.4-1.4-2.6-1.4-1.4 0-2.5.7-2.5 1.9 0 2.7 5 1.2 5 3.9 0 1.2-1.1 1.9-2.5 1.9-1.2 0-2.2-.5-2.6-1.4M12 6.5v1.7M12 15.8v1.7" />
      </svg>
      Acepta cripto
    </span>
  );
}

function Dato({ icono, etiqueta, extra, children }: { icono: keyof typeof ICONOS; etiqueta: string; extra?: ReactNode; children: ReactNode }) {
  return (
    <div className="dato-comercio">
      <span className="dato-icono">{ICONOS[icono]}</span>
      <dt>{etiqueta}</dt>
      <dd>{children}</dd>
      {extra}
    </div>
  );
}

// La variación se dice con flecha, signo y color: el color solo no alcanza.
function Variacion({ variacion }: { variacion: number | null }) {
  if (variacion === null) return <small>sin base</small>;
  const clase = variacion > 0 ? 'estado-ok' : variacion < 0 ? 'estado-riesgo' : '';
  const flecha = variacion > 0 ? 'M7 14l5-5 5 5' : variacion < 0 ? 'M7 10l5 5 5-5' : 'M6 12h12';
  return (
    <small className={`delta ${clase}`}>
      <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d={flecha} /></svg>
      {formatearVariacion(variacion)}
    </small>
  );
}

/** Tarjeta de comercio de la pantalla de sector: banda de color con nombre, estado y subrubro, datos en casillas, progreso, alertas y renovación. */
export function TarjetaComercio({ fila: c, ventas }: { fila: FilaCartera; ventas: readonly number[] }) {
  const estadoCob = estadoCobertura(c.cobertura);
  const pagado = formatearPorcentaje(c.fraccionPagada);
  return (
    <li className="tarjeta-comercio" data-id={c.clienteId}>
      <div className={`tcb-banda tcb-${c.estado}`}>
      <div className="tc-cabeza">
        <Enlace href={`/comercio/${c.clienteId}`} className="tc-nombre enlace-tarjeta" data-tic="tarjeta-comercio">{c.nombre}</Enlace>
        <span className={`tc-estado severidad-${c.estado}`}><IconoEstado estado={c.estado} tamano={15} />{etiquetaEstado(c.estado)}</span>
      </div>
      <div className="s6-chips">
        <span className="etiqueta-subrubro">{etiquetaRubro(c.rubro)}</span>
        {c.aceptaCripto && <ChipAceptaCripto />}
      </div>
      </div>
      <dl className="datos-comercio">
        <Dato icono="ventas" etiqueta="Ventas 30 días" extra={<dd className="sx-spark" aria-hidden="true"><Tendencia valores={ventas} /></dd>}><span className="valor-dato">{formatearCentavos(c.ventas30d)}</span><Variacion variacion={c.variacion30d} /></Dato>
        <Dato icono="cobertura" etiqueta="Cobertura">
          <span className="valor-dato">{formatearCobertura(c.cobertura)}</span>
          <small><span className={`chip-severidad severidad-${estadoCob}`}>{etiquetaEstado(estadoCob)}</span></small>
        </Dato>
        <Dato icono="prestamo" etiqueta="Préstamo"><span className="valor-dato">{formatearCentavos(c.montoPrestamo)}</span></Dato>
        <Dato icono="pago" etiqueta="Próximo pago"><span className="valor-dato">{c.proximoPago ? formatearFechaLarga(c.proximoPago) : 'Saldado'}</span></Dato>
      </dl>
      <div className="tc-progreso" role="img" aria-label={`Préstamo pagado: ${pagado}`}>
        <div className="progreso-barra"><i style={{ width: `${c.fraccionPagada * 100}%` }} /></div>
        <span className="tc-progreso-texto"><strong>{pagado}</strong> pagado</span>
      </div>
      <div className="sx-pie">
        <span className="sx-pie-chips">
          {c.alertas.map((a) => (
            <span key={a.tipo} className={`chip-severidad severidad-${a.severidad}`}>{etiquetaTipoAlerta(a.tipo)}</span>
          ))}
          {c.candidatoRenovar && <span className="etiqueta-candidato"><Telefono />Candidato a renovar</span>}
          {c.alertas.length === 0 && !c.candidatoRenovar && <span className="sx-sin-alertas">Sin alertas</span>}
        </span>
        {/* La tarjeta entera ya es el enlace (el nombre se estira): esto solo lo muestra. */}
        <span className="sx-ver" aria-hidden="true">Ver detalle →</span>
      </div>
    </li>
  );
}
