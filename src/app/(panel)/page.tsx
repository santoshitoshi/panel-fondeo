import { carteraDeLaPeticion } from '../../ui/datos/carteraDeLaPeticion.ts';
import { telefonosDe } from '../../ui/datos/cargarCartera.ts';
import { TarjetaSector } from '../../ui/componentes/TarjetaSector.tsx';
import { ChipCorte, ChipTexto } from '../../ui/componentes/Cabecera.tsx';
import { Kpi } from '../../ui/componentes/KpisSector.tsx';
import { KpiEstadoCartera } from '../../ui/componentes/KpiEstadoCartera.tsx';
import { CandidatosRenovar, RequierenAtencion } from '../../ui/componentes/ListasInicio.tsx';
import { ProximosPagos } from '../../ui/componentes/ProximosPagos.tsx';
import { formatearCentavos, formatearFechaLarga } from '../../core/formato.ts';
import { candidatosRenovar, kpisDeCartera, proximosPagos, requierenAtencion } from '../../core/inicio.ts';
import { totalesCartera } from '../../core/rubros.ts';
import { resumirSectores } from '../../core/sectores.ts';

export const dynamic = 'force-dynamic';

export default async function Inicio() {
  const { cartera, fechaCorte } = await carteraDeLaPeticion();
  const sectores = resumirSectores(cartera);
  const kpis = kpisDeCartera(cartera);
  const candidatos = candidatosRenovar(cartera);
  const telefonos = await telefonosDe(candidatos.map((c) => c.clienteId));
  return (
    <main className="pagina pagina-inicio">
      <header className="banda cabecera-inicio">
        <div className="banda-cuerpo">
          <div className="banda-titulo">
            <h1>Cartera</h1>
            <div className="chips-cabecera"><ChipCorte fecha={formatearFechaLarga(fechaCorte)} /></div>
          </div>
          <ChipTexto>{cartera.length} {cartera.length === 1 ? 'comercio' : 'comercios'}</ChipTexto>
        </div>
      </header>

      <dl className="kpis-sector kpis-cartera">
        <Kpi icono="prestado" tono="celeste" etiqueta="Monto prestado" valor={formatearCentavos(kpis.montoPrestado)} />
        <Kpi icono="saldo" tono="violeta" etiqueta="Saldo por cobrar" valor={formatearCentavos(kpis.saldoPorCobrar)} />
        <Kpi icono="cobrado" tono="ok" etiqueta="Cobrado este mes" valor={formatearCentavos(kpis.cobradoMes)} />
        <Kpi icono="atrasadas" tono="riesgo" etiqueta="Cuotas atrasadas" valor={kpis.cuotasAtrasadas} />
        <Kpi icono="candidatos" tono="indigo" etiqueta="Candidatos a renovar" valor={kpis.candidatos} />
        <KpiEstadoCartera totales={totalesCartera(cartera)} />
      </dl>

      <div className="encabezado-sectores">
        <h2 className="subtitulo">Sectores</h2>
        <span className="pastilla">Todos los sectores · {sectores.length} categorías</span>
      </div>
      <ul className="tarjetas-rubro">
        {sectores.map((r) => <li key={r.sector}><TarjetaSector resumen={r} /></li>)}
      </ul>

      <div className="listas-inicio">
        <RequierenAtencion comercios={requierenAtencion(cartera)} />
        <CandidatosRenovar candidatos={candidatos} telefonos={telefonos} />
        <ProximosPagos pagos={proximosPagos(cartera, fechaCorte)} />
      </div>
    </main>
  );
}
