import { notFound } from 'next/navigation';
import { carteraDeLaPeticion } from '../../../../ui/datos/carteraDeLaPeticion.ts';
import { ListaPagos } from '../../../../ui/componentes/ListaPagos.tsx';
import { Estimaciones } from '../../../../ui/componentes/Estimaciones.tsx';
import { Renovacion } from '../../../../ui/componentes/Renovacion.tsx';
import { Alertas } from '../../../../ui/componentes/Alertas.tsx';
import { Conciliacion } from '../../../../ui/componentes/Conciliacion.tsx';
import { Ventas } from '../../../../ui/componentes/Ventas.tsx';
import { DisenioDetalle } from '../../../../ui/componentes/DisenioDetalle.tsx';
import { KpisVentas } from '../../../../ui/componentes/KpisVentas.tsx';
import { MediosDePago, ProductoTop } from '../../../../ui/componentes/MediosYProducto.tsx';
import { SelectorFecha } from '../../../../ui/componentes/SelectorFecha.tsx';
import { ChipSector, ChipTexto, IconoAgentes, migaInicio, migaSector, Migas } from '../../../../ui/componentes/Cabecera.tsx';
import { periodosDesdeConsulta, tiposDesdeConsulta, vistaDelPeriodo } from '../../../../core/periodo.ts';
import { Prestamo } from '../../../../ui/componentes/Prestamo.tsx';
import { EstadoEtiqueta } from '../../../../ui/componentes/EstadoEtiqueta.tsx';
import { sectorDeRubro } from '../../../../core/sectores.ts';
import { InformeIA } from '../../../../ui/componentes/InformeIA.tsx';
import { EnvioMensual } from '../../../../ui/componentes/EnvioMensual.tsx';
import { destinatarioDe, redaccion } from '../../../../ui/datos/cargarCartera.ts';
import { vieneDeAgentes } from '../../../../core/origen.ts';
import { puede } from '../../../../core/permisos.ts';
import { sesionActual } from '../../../../ui/sesion/sesionActual.ts';
import { informeParaClienteDe, mesParaEnviar } from '../../../../core/informeParaCliente.ts';
import { etiquetaRubro, fraseEstado, nombreMes } from '../../../../core/formato.ts';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ periodo?: string | string[]; medios?: string | string[]; producto?: string | string[]; grafico?: string | string[]; graficomedios?: string | string[]; desde?: string | string[] }> };

export default async function Detalle({ params, searchParams }: Props) {
  const { id } = await params;
  const sesion = await sesionActual();
  const consulta = await searchParams;
  const periodos = periodosDesdeConsulta(consulta);
  const tipos = tiposDesdeConsulta(consulta);
  const { clientes, fechasHabilitadas } = await carteraDeLaPeticion();
  const c = clientes.find((x) => x.clienteId === id);
  if (!c) notFound();
  const sector = sectorDeRubro(c.rubro);
  const destinatario = await destinatarioDe(c.clienteId);
  const mesEnvio = mesParaEnviar(c.meses);

  return (
    <main className="pagina">
      <DisenioDetalle
        sector={sector}
        hrefPdf={`/informe/${c.clienteId}/pdf`}
        accionesIA={(
          <>
            <InformeIA
              clienteId={c.clienteId} nombre={c.nombre} fechaCorte={c.fechaCorte} proyeccion={c.proyeccion} estadoPrestamo={c.estadoPrestamo}
              meses={[...c.meses].reverse().map((m) => ({ mes: m.mes, etiqueta: nombreMes(m.mes), parcial: m.parcial }))}
            />
            {destinatario !== undefined && (
              // Al navegador solo viaja el informe del cliente (lista blanca), nunca el informe interno (D63).
              <EnvioMensual clienteId={c.clienteId} nombre={c.nombre} fechaCorte={c.fechaCorte} destinatario={destinatario} informe={mesEnvio === null ? null : informeParaClienteDe(c, mesEnvio)} puedeAprobar={puede(sesion?.rol, 'aprobar_envios')} aprobacionObligatoria={redaccion().activa()} persona={sesion === null ? null : { usuario: sesion.usuario, rol: sesion.rol }} />
            )}
          </>
        )}
        estado={<EstadoEtiqueta estado={c.estado} frase={fraseEstado(c.alertas)} />}
        identidad={(
          <>
            {/* Desde Agentes la miga intermedia vuelve a la bandeja en lugar de ir al sector (D109). */}
            <Migas items={[migaInicio, vieneDeAgentes(consulta.desde) ? { texto: 'Agentes', href: '/agentes#bandeja', icono: <IconoAgentes /> } : migaSector(sector, `/sector/${sector}`), { texto: c.nombre }]} />
            <div className="banda-titulo">
              <h1>{c.nombre}</h1>
              <div className="chips-cabecera">
                <ChipSector sector={sector} />
                <ChipTexto>{etiquetaRubro(c.rubro)}</ChipTexto>
                <SelectorFecha fecha={c.fechaCorte} desde={fechasHabilitadas.desde} hasta={fechasHabilitadas.hasta} />
              </div>
            </div>
          </>
        )}
        tarjetas={[
          { id: 'kpis', titulo: 'Indicadores', contenido: <KpisVentas c={c} /> },
          { id: 'alertas', titulo: 'Alertas', contenido: <Alertas alertas={c.alertas} diasDeHistoria={c.diasDeHistoria} historiaParaCaida={c.historiaParaCaida} /> },
          { id: 'renovacion', titulo: 'Renovación', contenido: <Renovacion renovacion={c.renovacion} /> },
          { id: 'ventas', titulo: 'Ventas diarias', contenido: <Ventas vista={vistaDelPeriodo(c, periodos.periodo)} periodos={periodos} tipos={tipos} /> },
          { id: 'medios', titulo: 'Medios de pago', contenido: <MediosDePago medios={vistaDelPeriodo(c, periodos.medios)} periodos={periodos} tipos={tipos} /> },
          { id: 'producto', titulo: 'Producto más vendido', contenido: <ProductoTop producto={vistaDelPeriodo(c, periodos.producto)} periodos={periodos} tipos={tipos} /> },
          { id: 'prestamo', titulo: 'Préstamo', contenido: <Prestamo c={c} /> },
          {
            id: 'pagos', titulo: 'Pagos',
            contenido: (
              <section className="seccion">
                <h2>Pagos <small>{c.pagos.length}</small></h2>
                {c.pagos.length === 0 ? <p className="vacio">Todavía no hay pagos.</p> : <ListaPagos pagos={c.pagos} />}
              </section>
            ),
          },
          { id: 'estimaciones', titulo: 'Estimaciones', contenido: <Estimaciones proyeccion={c.proyeccion} /> },
          { id: 'conciliacion', titulo: 'Conciliación', contenido: <Conciliacion conciliacion={c.conciliacion} /> },
        ]}
      />
    </main>
  );
}
