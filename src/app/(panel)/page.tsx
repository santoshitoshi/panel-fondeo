import { carteraDeLaPeticion } from '../../ui/datos/carteraDeLaPeticion.ts';
import { destinatariosDe, redaccion, telefonosDe } from '../../ui/datos/cargarCartera.ts';
import { TarjetaSector } from '../../ui/componentes/TarjetaSector.tsx';
import { PortadaInicio } from '../../ui/componentes/PortadaInicio.tsx';
import { GraficoCobranza } from '../../ui/componentes/GraficoCobranza.tsx';
import { Kpi } from '../../ui/componentes/KpisSector.tsx';
import { KpiEstadoCartera } from '../../ui/componentes/KpiEstadoCartera.tsx';
import { CandidatosRenovar, RequierenAtencion } from '../../ui/componentes/ListasInicio.tsx';
import { ProximosPagos } from '../../ui/componentes/ProximosPagos.tsx';
import { SelectorSemanas } from '../../ui/componentes/SelectorSemanas.tsx';
import type { ComercioEnvio, Contacto } from '../../core/centralEnvios.ts';
import { mesParaEnviar } from '../../core/informeParaCliente.ts';
import { fraseResumen, momentoDeFecha, leerSemanas, saludoPorHora, tendenciasDeKpi, textoCumplimiento } from '../../core/cobranza.ts';
import { formatearCentavos } from '../../core/formato.ts';
import { candidatosRenovar, detalleKpis, kpisDeCartera, proximosPagos, requierenAtencion, textoCandidatosPorSector, textoComerciosAtrasados, textoPrestamos } from '../../core/inicio.ts';
import { totalesCartera } from '../../core/rubros.ts';
import { resumirSectores } from '../../core/sectores.ts';
import { primerNombreDe } from '../../core/nombresDemo.ts';
import { puede } from '../../core/permisos.ts';
import { sesionActual } from '../../ui/sesion/sesionActual.ts';

export const dynamic = 'force-dynamic';

/** Hora de Puerto Rico (0 a 23): el servidor puede estar en otra zona. */
const horaLocal = () => Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/Puerto_Rico' }).format(new Date()));

export default async function Inicio({ searchParams }: { searchParams: Promise<{ semanas?: string | string[] }> }) {
  const sesion = await sesionActual();
  const semanasElegidas = leerSemanas((await searchParams).semanas);
  const { cartera, clientes, fechaCorte, fechasHabilitadas, cobranza } = await carteraDeLaPeticion();
  const sectores = resumirSectores(cartera);
  const kpis = kpisDeCartera(cartera);
  const tendencias = tendenciasDeKpi(cobranza.semanas, cobranza.mensual);
  const candidatos = candidatosRenovar(cartera);
  const detalle = detalleKpis(cartera);
  const enRiesgo = requierenAtencion(cartera);
  const telefonos = await telefonosDe(candidatos.map((c) => c.clienteId));
  const comerciosEnvio: ComercioEnvio[] = clientes.map((c) => ({ clienteId: c.clienteId, nombre: c.nombre, mes: mesParaEnviar(c.meses) }));
  const destinatarios = await destinatariosDe(comerciosEnvio.map((c) => c.clienteId));
  const contactos: Record<string, Contacto> = Object.fromEntries(Object.entries(destinatarios).map(([id, d]) => [id, { email: d.email, whatsapp: d.whatsapp }]));
  return (
    <main className="pagina pagina-inicio">
      <PortadaInicio saludo={saludoPorHora(horaLocal())} nombre={primerNombreDe(sesion?.usuario ?? 'analista')} frase={fraseResumen(enRiesgo.length, candidatos.length, momentoDeFecha(fechaCorte, fechasHabilitadas.hasta))} fechas={{ fecha: fechaCorte, ...fechasHabilitadas }} comercios={comerciosEnvio} contactos={contactos} puedeAprobar={puede(sesion?.rol, 'aprobar_envios')} aprobacionObligatoria={redaccion().activa()} persona={sesion === null ? null : { usuario: sesion.usuario, rol: sesion.rol }} />

      <dl className="kpis-sector kpis-cartera">
        <Kpi icono="prestado" tono="cian" etiqueta="Monto prestado" valor={formatearCentavos(kpis.montoPrestado)} sub={textoPrestamos(detalle.prestamos)} />
        <Kpi icono="saldo" tono="fucsia" etiqueta="Saldo por cobrar" valor={formatearCentavos(kpis.saldoPorCobrar)} tendencia={tendencias.saldo.tendencia} variacion={tendencias.saldo.variacion} />
        <Kpi icono="cobrado" tono="azul" etiqueta="Cobrado este mes" valor={formatearCentavos(kpis.cobradoMes)} tendencia={tendencias.cobrado.tendencia} sub={textoCumplimiento(tendencias.cobrado.porcentajeEsperado)} />
        <Kpi icono="atrasadas" tono="rojo" etiqueta="Cuotas atrasadas" valor={kpis.cuotasAtrasadas} sub={textoComerciosAtrasados(detalle.comerciosAtrasados)} />
        <Kpi icono="candidatos" tono="verde" etiqueta="Candidatos a renovar" valor={kpis.candidatos} sub={textoCandidatosPorSector(detalle.candidatosPorSector)} />
        <KpiEstadoCartera totales={totalesCartera(cartera)} />
      </dl>

      <section className="seccion seccion-cobranza">
        <div className="encabezado-tarjeta">
          <h2>Cobranza semanal <small>últimas {semanasElegidas} semanas</small></h2>
          <SelectorSemanas semanas={semanasElegidas} />
        </div>
        <GraficoCobranza semanas={cobranza.semanas.slice(-semanasElegidas)} />
      </section>

      <div className="encabezado-sectores">
        <h2 className="subtitulo">Sectores</h2>
        <span className="pastilla">Todos los sectores · {sectores.length} categorías</span>
      </div>
      <ul className="tarjetas-rubro">
        {sectores.map((r) => <li key={r.sector}><TarjetaSector resumen={r} /></li>)}
      </ul>

      <div className="listas-inicio">
        <RequierenAtencion comercios={enRiesgo} />
        <CandidatosRenovar candidatos={candidatos} telefonos={telefonos} />
        <ProximosPagos pagos={proximosPagos(cartera, fechaCorte)} />
      </div>
    </main>
  );
}
