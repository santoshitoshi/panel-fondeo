import type { ReactNode } from 'react';
import type { Alerta } from '../../core/alertas.ts';
import { DIAS_PARA_CAIDA } from '../../core/alertas.ts';
import { etiquetaEstado, explicarAlerta, filasConciliacion } from '../../core/formato.ts';

const Trazos = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
);
const ICONOS: Record<Alerta['tipo'], ReactNode> = {
  caida_ventas: <Trazos><path d="M3 7l6 6 4-4 8 8M21 11v6h-6" /></Trazos>,
  cobertura_baja: <Trazos><path d="M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6z" /><path d="M12 9v4M12 16h.01" /></Trazos>,
  conciliacion: <Trazos><path d="M4 7h13l-3-3M20 17H7l3 3" /></Trazos>,
  pagos_atrasados: <Trazos><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Trazos>,
};

export const IconoOk = () => <Trazos><circle cx="12" cy="12" r="9" /><path d="M8 12.5l3 3 5-6" /></Trazos>;

function TablaConciliacion({ alerta }: { alerta: Extract<Alerta, { tipo: 'conciliacion' }> }) {
  return (
    <div className="tabla-scroll ac-tabla">
      <table className="tabla tabla-compacta">
        <thead><tr><th>Semana</th><th className="num">Depositado</th><th className="num">Esperado</th><th className="num">Faltante $</th><th className="num">%</th></tr></thead>
        <tbody>
          {filasConciliacion(alerta).map((f) => (
            <tr key={`${f.semana}-${f.origen}`}>
              <td data-etiqueta="Semana">{f.semana}<small>{f.origen}</small></td>
              <td className="num" data-etiqueta="Depositado">{f.depositado}</td>
              <td className="num" data-etiqueta="Esperado">{f.esperado}</td>
              <td className="num estado-riesgo" data-etiqueta="Faltante $"><strong>{f.faltante}</strong></td>
              <td className="num estado-riesgo" data-etiqueta="%"><strong>{f.pct}</strong></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Alertas({ alertas, diasDeHistoria, historiaParaCaida }: { alertas: Alerta[]; diasDeHistoria: number; historiaParaCaida: boolean }) {
  const peor = alertas.some((a) => a.severidad === 'riesgo') ? 'riesgo' : alertas.length > 0 ? 'atencion' : 'ok';
  return (
    <section className={`seccion tarjeta-estado fondo-${peor}`}>
      <h2>Alertas <small>{alertas.length}</small></h2>
      {!historiaParaCaida && (
        <p className="alerta-detalle">Sin historia suficiente para la caída de ventas: hay {diasDeHistoria} de {DIAS_PARA_CAIDA} días con datos.</p>
      )}
      {alertas.length === 0 ? (
        <p className="estado-vacio"><span className="icono-estado estado-ok"><IconoOk /></span>Sin alertas activas.</p>
      ) : (
        <ul className="lista-alertas">
          {alertas.map((a) => {
            const { titulo, detalle } = explicarAlerta(a);
            return (
              <li key={a.tipo} className="alerta">
                <p className="alerta-cabeza">
                  <span className={`icono-estado estado-${a.severidad}`}>{ICONOS[a.tipo]}</span>
                  <span className="alerta-titulo">{titulo}</span>
                  <span className={`chip-severidad severidad-${a.severidad}`}>{etiquetaEstado(a.severidad)}</span>
                </p>
                {a.tipo === 'conciliacion' ? <TablaConciliacion alerta={a} /> : detalle.map((linea) => <p key={linea} className="alerta-detalle">{linea}</p>)}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
