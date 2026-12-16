'use client';

import { Fragment, useId, useRef, useState } from 'react';
import type { ConfigCobranza } from '../../core/agentes.ts';
import type { RegistroActividad } from '../../core/actividad.ts';
import { ETIQUETA_PARTE } from '../../core/bandeja.ts';
import { leerTareaAnalista } from '../../core/cobranzaPreventiva.ts';
import { ETIQUETA_CANAL } from '../../core/envios.ts';
import { hrefComercioDesdeAgentes } from '../../core/origen.ts';
import { conteoPorFiltro, filtrarFilas, FILAS_VISIBLES, FILTROS_BANDEJA, recortarFilas, resumenDeAprobacion, textoBotonAprobar, type FiltroBandeja } from '../../core/filtrosBandeja.ts';
import { formatearFechaLarga } from '../../core/formato.ts';
import { motivoSinPermiso } from '../../core/permisos.ts';
import type { FilaBandeja } from '../../core/resolucionBandeja.ts';
import { cuentaDeInformes, seccionesDeBandeja, textoBotonInformes, tipoDeMensaje, type IdSeccion } from '../../core/seccionesBandeja.ts';
import { Trazos } from './Casilla.tsx';
import { ConfirmarAprobacion } from './ConfirmarAprobacion.tsx';
import { Enlace } from './Enlace.tsx';
import { IconoBuzon, IconoCanal, IconoCandado } from './IconosEnvio.tsx';
import { MensajeDeBandeja } from './MensajeDeBandeja.tsx';
import { VacioAgentes } from './VacioAgentes.tsx';

type Props = {
  filas: readonly FilaBandeja[];
  /** Los avisos al analista de la fecha que se ve: informativos, no se aprueban ni le llegan al cliente. */
  internos: readonly RegistroActividad[];
  nombres: Readonly<Record<string, string>>;
  configCobranza: ConfigCobranza;
  puedeAprobar: boolean;
  ocupado: boolean;
  onResolver: (filas: FilaBandeja[], decision: 'aprobar' | 'rechazar') => void;
};

const Flecha = () => (
  <svg className="bj-flecha" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
);

/** El nombre de un comercio como enlace a su detalle. Todos los roles pueden verlo; lo que se hace ahí lo controla cada acción. */
const NombreComercio = ({ clienteId, nombre }: { clienteId: string; nombre: string }) => (
  <Enlace className="bj-nombre" href={hrefComercioDesdeAgentes(clienteId)}>{nombre}</Enlace>
);

/** Los casos que no se resuelven con un mensaje: bloque propio, abierto, una línea por comercio. */
function ContactoDirecto({ avisos, nombres }: { avisos: readonly RegistroActividad[]; nombres: Props['nombres'] }) {
  return (
    <details className="bj-contacto" open>
      <summary>
        <Trazos><path d="M12 4l9 16H3z" /><path d="M12 10v5M12 17.5v.01" /></Trazos>
        <h3>Requieren contacto directo ({avisos.length})</h3>
        <Flecha />
      </summary>
      <p className="bj-contacto-nota">Aviso interno: no se aprueba ni le llega al cliente.</p>
      <ul>
        {avisos.map((r) => {
          const nombre = (r.clienteId === null ? undefined : nombres[r.clienteId]) ?? 'Comercio';
          const datos = leerTareaAnalista(r.detalle);
          return (
            <li key={r.id}>
              <strong>{r.clienteId === null ? nombre : <NombreComercio clienteId={r.clienteId} nombre={nombre} />}</strong>
              {datos === null
                ? <span>{r.detalle}</span>
                : (
                  <>
                    <span className="bj-dato">{datos.monto} atrasados</span>
                    <span className="bj-dato">{datos.dias} días de atraso</span>
                    <span>Contactar y acordar un plan de pago</span>
                  </>
                )}
              {r.clienteId !== null && (
                <Enlace className="boton bj-ver-comercio" href={hrefComercioDesdeAgentes(r.clienteId)} aria-label={`Ver comercio ${nombre}`}>Ver comercio</Enlace>
              )}
            </li>
          );
        })}
      </ul>
    </details>
  );
}

/** La bandeja de aprobación única de los agentes (D87): un mensaje por cliente y día. Con filtros por agente (D89) y por secciones (D107). */
export function BandejaAgentes({ filas, internos, nombres, configCobranza, puedeAprobar, ocupado, onResolver }: Props) {
  const idBase = useId();
  const sinPermiso = puedeAprobar ? undefined : motivoSinPermiso('aprobar_envios');
  const [filtro, setFiltro] = useState<FiltroBandeja>('todos');
  const [informesAbiertos, setInformesAbiertos] = useState(false);
  const [completas, setCompletas] = useState<readonly IdSeccion[]>([]);
  // Las filas que se están confirmando: se envía exactamente lo que el diálogo resumió.
  const [porConfirmar, setPorConfirmar] = useState<FilaBandeja[] | null>(null);
  const filtros = useRef<HTMLDivElement>(null);
  const conteo = conteoPorFiltro(filas);
  const filtradas = filtrarFilas(filas, filtro);
  // Los avisos internos salen de la cobranza: se ven en "Todos" y en "Cobranza".
  const avisos = filtro === 'todos' || filtro === 'cobranza' ? internos : [];
  const elegir = (f: FiltroBandeja) => {
    setFiltro(f);
    setCompletas([]);
  };
  const bloqueado = { disabled: ocupado || !puedeAprobar, 'data-motivo': sinPermiso, 'aria-describedby': puedeAprobar ? undefined : `${idBase}-permiso` };

  const tarjeta = (f: FilaBandeja) => (
    <li key={f.clave} className="bj-tarjeta" data-tipo={tipoDeMensaje(f.partes)}>
      <div className="bj-info">
        <div className="bj-titulo">
          <strong>{f.clienteId === null ? f.titulo : <NombreComercio clienteId={f.clienteId} nombre={f.titulo} />}</strong>
          <span className="bj-meta">
            {f.clienteId === null ? <><IconoCandado />Correo interno</> : <><IconoCanal canal={f.canal} />{ETIQUETA_CANAL[f.canal]}</>}
            <span>· {formatearFechaLarga(f.fecha)}</span>
          </span>
        </div>
        <span className="bj-chips">
          {f.partes.map((p, i) => (
            <Fragment key={p}>
              {i > 0 && <span className="bj-mas">+</span>}
              <span className="bj-chip" data-parte={p}>{ETIQUETA_PARTE[p]}</span>
            </Fragment>
          ))}
        </span>
        <p className="bj-previa">{f.resumen}</p>
      </div>
      <div className="bj-botones">
        <button type="button" className="boton" {...bloqueado} onClick={() => onResolver([f], 'rechazar')}>Rechazar</button>
        <button type="button" className="boton boton-primario" {...bloqueado} onClick={() => onResolver([f], 'aprobar')}>Aprobar</button>
      </div>
      <MensajeDeBandeja fila={f} configCobranza={configCobranza} />
    </li>
  );

  return (
    <div className="bj">
      {filas.length > 0 && (
        <div className="bj-barra">
          <div ref={filtros} className="bj-filtros" role="group" aria-label="Filtrar por agente">
            {FILTROS_BANDEJA.map((f) => (
              <button key={f.id} type="button" className="bj-filtro" aria-pressed={filtro === f.id} onClick={() => elegir(f.id)}>{f.etiqueta} ({f.id === 'informe_cliente' ? cuentaDeInformes(filas) : conteo[f.id]})</button>
            ))}
          </div>
          {filtradas.length > 0 && (filtro !== 'todos' || filtradas.length > 1) && (
            <button type="button" className="boton boton-primario bj-lote-todos" {...bloqueado} aria-haspopup="dialog" onClick={() => setPorConfirmar(filtradas)}>
              {textoBotonAprobar(resumenDeAprobacion(filtradas))}
            </button>
          )}
        </div>
      )}
      {!puedeAprobar && <p id={`${idBase}-permiso`} className="bj-permiso"><IconoCandado />{sinPermiso}</p>}
      {avisos.length > 0 && <ContactoDirecto avisos={avisos} nombres={nombres} />}
      {filtradas.length === 0 && (
        <VacioAgentes icono={<IconoBuzon />} titulo={filtro === 'todos' ? 'No hay mensajes por aprobar' : `No hay mensajes de ${FILTROS_BANDEJA.find((f) => f.id === filtro)!.etiqueta} por aprobar`}>Lo que preparen los agentes aparece acá, un mensaje por cliente y día.</VacioAgentes>
      )}
      {seccionesDeBandeja(filtradas).map((s) => {
        const plegable = s.id === 'informes';
        const abierta = !plegable || informesAbiertos;
        const completa = completas.includes(s.id);
        const { visibles, ocultas } = recortarFilas(s.filas, completa);
        const idLista = `${idBase}-${s.id}`;
        const titulo = <>{s.titulo} <span className="bj-cuenta">{s.filas.length}</span></>;
        return (
          <section key={s.id} className="bj-seccion" data-seccion={s.id} aria-labelledby={`${idLista}-titulo`}>
            <header className="bj-seccion-cabeza">
              <h3 id={`${idLista}-titulo`}>
                {plegable
                  ? <button type="button" className="bj-plegar" aria-expanded={abierta} aria-controls={idLista} onClick={() => setInformesAbiertos(!abierta)}><Flecha />{titulo}</button>
                  : titulo}
              </h3>
              {s.id === 'informes' && (
                <button type="button" className="boton boton-primario bj-lote" {...bloqueado} aria-haspopup="dialog" onClick={() => setPorConfirmar(s.filas)}>{textoBotonInformes(s.filas.length)}</button>
              )}
            </header>
            <div id={idLista} hidden={!abierta}>
              <ul className="bj-lista">{visibles.map(tarjeta)}</ul>
              {s.filas.length > FILAS_VISIBLES && (
                <button type="button" className="boton bj-ver-todas" aria-expanded={completa} onClick={() => setCompletas(completa ? completas.filter((id) => id !== s.id) : [...completas, s.id])}>
                  {completa ? 'Ver menos' : `Ver todas (${ocultas} más)`}
                </button>
              )}
            </div>
          </section>
        );
      })}
      {porConfirmar !== null && (
        <ConfirmarAprobacion
          resumen={resumenDeAprobacion(porConfirmar)}
          onCancelar={() => setPorConfirmar(null)}
          onConfirmar={() => {
            setPorConfirmar(null);
            // El botón de lote se deshabilita o desaparece al enviar: el foco queda en el filtro activo.
            filtros.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
            onResolver(porConfirmar, 'aprobar');
          }}
        />
      )}
    </div>
  );
}
