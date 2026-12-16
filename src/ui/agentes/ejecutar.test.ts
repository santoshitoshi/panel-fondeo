import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIGS_PREDETERMINADAS } from '../../core/agentes.ts';
import { motivoSinPermiso, type Rol } from '../../core/permisos.ts';
import { textoMensajeDelDia } from '../../core/avisoParaCliente.ts';
import { mesParaEnviar } from '../../core/informeParaCliente.ts';
import type { PedidoMensaje } from '../../core/pedidoMensaje.ts';
import type { PedidoRedaccion, SolicitudEnvio, SolicitudInterna } from '../../providers/interfaces.ts';
import { CAMPOS_DEL_AVISO } from '../../core/avisoParaCliente.ts';
import { redaccionDePlantilla } from '../../core/redaccionMensajes.ts';
import { cargarCartera, destinatarioDe, destinatarioInternoDe, resumirCartera } from '../datos/cargarCartera.ts';
import { almacenEnMemoria } from '../../providers/almacen.ts';
import { claveDeMensaje } from '../../core/textoAprobado.ts';
import { armarResumenDiario, entregarResumenDiario, prepararAgente, resolverPedidos, textoDelMensaje, vistaPreviaCobranza, type Dependencias } from './ejecutar.ts';

const config = { ...CONFIGS_PREDETERMINADAS.cobranza, activo: true };
const FECHA = '2026-12-13';

/** Dependencias reales (datos del mock) con el envío espiado: nada sale, y se ve qué recibió cada canal. */
function deps() {
  const clientes: SolicitudEnvio[] = [];
  const internos: SolicitudInterna[] = [];
  const d: Dependencias = {
    textos: almacenEnMemoria(),
    redaccion: redaccionDePlantilla,
    cartera: cargarCartera,
    destinatario: destinatarioDe,
    resumir: resumirCartera,
    destinatarioInterno: destinatarioInternoDe,
    enviar: async (s) => { clientes.push(s); return { estado: 'enviado_simulado', fecha: s.contenido.aviso?.alCorte ?? s.contenido.informe!.alCorte }; },
    enviarInterno: async (s) => { internos.push(s); return { estado: 'enviado_simulado', fecha: s.fecha }; },
  };
  return { d, clientes, internos };
}

const amable: PedidoMensaje = { origenes: ['cobranza:c-lavadero-3:2026-12-13'], clienteId: 'c-lavadero-3', fecha: FECHA, canal: 'email', partes: ['amable'], mes: null };

test('preparar la cobranza: ítems para la bandeja y avisos al analista aparte; no se envía nada', async () => {
  const { d, clientes, internos } = deps();
  const r = await prepararAgente('cobranza', d, { config, canales: { 'c-lavadero-3': 'whatsapp' } });
  assert.deepEqual(r.items.map((i) => i.clienteId).sort(), ['c-autos', 'c-ferreteria', 'c-lavadero', 'c-lavadero-3', 'c-lavadero-4']);
  assert.equal(r.items.find((i) => i.clienteId === 'c-lavadero-3')!.canal, 'whatsapp');
  assert.deepEqual(r.avisosAlAnalista.map((a) => a.clienteId).sort(), ['c-autos', 'c-ferreteria', 'c-lavadero-4']);
  assert.equal(r.fecha, FECHA);
  assert.equal(clientes.length + internos.length, 0);
});

test('preparar el informe al prestamista: una fila sin comercio y la vista previa del correo', async () => {
  const { d, clientes, internos } = deps();
  const r = await prepararAgente('informe_prestamista', d, { config, canales: {} });
  assert.deepEqual(r.items.map((i) => [i.id, i.clienteId]), [['informe_prestamista:2026-12-13', null]]);
  assert.equal(r.vistaPrevia?.asunto, 'Informe de la cartera · diciembre 2026');
  assert.equal(clientes.length + internos.length, 0);
});

test('el resumen diario se entrega al correo interno del analista, sin aprobación, con las mismas acciones de hoy', async () => {
  const { d, internos, clientes } = deps();
  const r = await entregarResumenDiario(d, { config });
  assert.equal(r.fecha, FECHA);
  assert.ok(r.acciones > 0);
  assert.equal(r.avisosAlAnalista, 3);
  assert.equal(internos.length, 1);
  assert.equal(internos[0]!.destino, 'analista');
  assert.equal(internos[0]!.destinatario, 'analista@fondeo.example');
  assert.equal(internos[0]!.adjunto, null);
  assert.equal(clientes.length, 0);
});

test('el Analista no aprueba ni rechaza: el servidor lo rechaza por su rol y no envía nada', async () => {
  for (const decision of ['aprobar', 'rechazar'] as const) {
    const { d, clientes, internos } = deps();
    const r = await resolverPedidos('analista', decision, [amable], { config }, d);
    assert.deepEqual(r, { ok: false, error: motivoSinPermiso('aprobar_envios') });
    assert.equal(clientes.length + internos.length, 0);
  }
  const { d } = deps();
  for (const rol of [null, undefined]) assert.equal((await resolverPedidos(rol, 'aprobar', [amable], { config }, d)).ok, false);
});

test('Supervisor y Administrador aprueban: el aviso sale al comercio correcto, con su contacto y solo con la lista blanca', async () => {
  for (const rol of ['supervisor', 'administrador'] as Rol[]) {
    const { d, clientes } = deps();
    const r = await resolverPedidos(rol, 'aprobar', [amable], { config }, d);
    assert.ok(r.ok);
    assert.deepEqual(r.resultados, [{ origenes: amable.origenes, ok: true, fecha: FECHA }]);
    assert.equal(clientes.length, 1);
    const s = clientes[0]!;
    assert.equal(s.clienteId, 'c-lavadero-3');
    assert.equal(s.destinatario, (await destinatarioDe('c-lavadero-3'))!.email);
    assert.equal(s.contenido.informe, undefined);
    assert.equal(s.contenido.aviso!.tipo, 'amable');
    const otros = (await cargarCartera()).clientes.filter((c) => c.clienteId !== 'c-lavadero-3');
    for (const o of otros) assert.ok(!JSON.stringify(s).includes(o.nombre), o.nombre);
  }
});

test('un mensaje combinado (informe mensual + aviso) sale UNA sola vez, con las dos partes', async () => {
  const { d, clientes } = deps();
  const combinado: PedidoMensaje = { ...amable, origenes: ['informe_cliente:c-lavadero-3:2026-11-email', amable.origenes[0]!], partes: ['informe_mensual', 'amable'], mes: '2026-11' };
  const r = await resolverPedidos('supervisor', 'aprobar', [combinado], { config }, d);
  assert.ok(r.ok && r.resultados[0]!.ok);
  assert.equal(clientes.length, 1);
  assert.equal(clientes[0]!.contenido.informe!.mes, '2026-11');
  assert.equal(clientes[0]!.contenido.aviso!.tipo, 'amable');
});

test('el servidor revisa que el aviso siga aplicando: un "firme" para quien lleva 6 días no sale', async () => {
  const { d, clientes } = deps();
  const r = await resolverPedidos('supervisor', 'aprobar', [{ ...amable, partes: ['firme'] }], { config }, d);
  assert.ok(r.ok);
  assert.equal(r.resultados[0]!.ok, false);
  assert.equal(clientes.length, 0);
});

test('un comercio o un mes que no existen, o una fecha sin datos, fallan sin frenar a los demás', async () => {
  const { d, clientes } = deps();
  const pedidos: PedidoMensaje[] = [
    { ...amable, clienteId: 'c-fantasma', origenes: ['x'] },
    { ...amable, partes: ['informe_mensual'], mes: '2020-01', origenes: ['y'] },
    { ...amable, fecha: '2030-01-01', origenes: ['z'] },
    amable,
  ];
  const r = await resolverPedidos('administrador', 'aprobar', pedidos, { config }, d);
  assert.ok(r.ok);
  assert.deepEqual(r.resultados.map((x) => x.ok), [false, false, false, true]);
  assert.equal(clientes.length, 1);
});

test('el informe al prestamista sale al correo interno del inversor con el PDF adjunto, y solo si aprueba quien puede', async () => {
  const pedido: PedidoMensaje = { origenes: ['informe_prestamista:2026-12-13'], clienteId: null, fecha: FECHA, canal: 'email', partes: ['informe_prestamista'], mes: null };
  const a = deps();
  assert.equal((await resolverPedidos('analista', 'aprobar', [pedido], { config }, a.d)).ok, false);
  assert.equal(a.internos.length, 0);
  const s = deps();
  const r = await resolverPedidos('supervisor', 'aprobar', [pedido], { config }, s.d);
  assert.ok(r.ok && r.resultados[0]!.ok);
  assert.equal(s.internos.length, 1);
  assert.equal(s.internos[0]!.destino, 'prestamista');
  assert.equal(s.internos[0]!.destinatario, 'inversor@fondeo.example');
  assert.equal(s.internos[0]!.adjunto, 'resumen-cartera-2026-12-13.pdf');
  assert.equal(s.clientes.length, 0);
});

test('rechazar no envía nada: solo confirma, y lo puede hacer quien puede aprobar', async () => {
  const { d, clientes, internos } = deps();
  const r = await resolverPedidos('supervisor', 'rechazar', [amable], { config }, d);
  assert.ok(r.ok);
  assert.deepEqual(r.resultados, [{ origenes: amable.origenes, ok: true, fecha: FECHA }]);
  assert.equal(clientes.length + internos.length, 0);
});

test('un fallo del canal en un mensaje no frena a los demás ni se cuela como éxito', async () => {
  const { d } = deps();
  let n = 0;
  d.enviar = async () => { if (n++ === 0) throw new Error('canal caído'); return { estado: 'enviado_simulado', fecha: FECHA }; };
  const dos: PedidoMensaje[] = [amable, { ...amable, clienteId: 'c-lavadero', partes: ['recordatorio'], origenes: ['cobranza:c-lavadero:2026-12-13'] }];
  const r = await resolverPedidos('supervisor', 'aprobar', dos, { config }, d);
  assert.ok(r.ok);
  assert.deepEqual(r.resultados.map((x) => x.ok), [false, true]);
});

test('la vista previa de la cobranza muestra un ejemplo real de cada escalón, con el aviso al analista aparte, y no envía nada', async () => {
  const { d, clientes, internos } = deps();
  const v = await vistaPreviaCobranza(d, { config });
  assert.equal(v.fecha, FECHA);
  assert.deepEqual(v.ejemplos.map((e) => [e.paso, e.comercio]), [['firme', 'Autos Isla Rent'], ['amable', 'Lavadero Express Caguas'], ['recordatorio', 'Lavadero Burbujas']]);
  assert.deepEqual(v.cantidades, { recordatorio: 1, amable: 1, firme: 3, analista: 3 });
  for (const e of v.ejemplos) assert.match(e.cuerpo, /cobranza@fondeo\.example/); // todo aviso trae una forma de contacto
  assert.match(v.ejemplos[0]!.avisoAnalista ?? '', /contacto directo/); // el firme de 13 días suma el aviso interno
  assert.equal(v.ejemplos[1]!.avisoAnalista, null);
  assert.equal(clientes.length + internos.length, 0);
});

test('la vista previa de la cobranza respeta los escalones configurados', async () => {
  const { d } = deps();
  const v = await vistaPreviaCobranza(d, { config: { ...config, diasFirme: 20, diasAnalista: 30 } });
  assert.deepEqual(v.cantidades, { recordatorio: 1, amable: 4, firme: 0, analista: 0 });
  assert.deepEqual(v.ejemplos.map((e) => e.paso), ['amable', 'recordatorio']);
});

test('la vista previa del resumen diario arma el mismo correo que se entrega, pero no lo entrega', async () => {
  const { d, internos } = deps();
  const vista = await armarResumenDiario(d, { config });
  assert.equal(internos.length, 0);
  const entregado = await entregarResumenDiario(d, { config });
  assert.equal(entregado.asunto, vista.asunto);
  assert.equal(entregado.cuerpo, vista.cuerpo);
  assert.equal(internos[0]!.cuerpo, vista.cuerpo);
});

test('"Ver mensaje" muestra exactamente lo que recibe el cliente al aprobar (informe y aviso combinados) y no envía nada', async () => {
  const informe = await cargarCartera();
  const mes = mesParaEnviar(informe.clientes.find((c) => c.clienteId === 'c-lavadero-3')!.meses)!;
  const combinado: PedidoMensaje = { ...amable, origenes: [...amable.origenes, `informe_cliente:c-lavadero-3:${mes}-email`], partes: ['informe_mensual', 'amable'], mes };
  const { d, clientes, internos } = deps();
  const vista = await textoDelMensaje(d, combinado, { config });
  assert.ok(vista.ok);
  assert.equal(clientes.length + internos.length, 0);
  await resolverPedidos('supervisor', 'aprobar', [combinado], { config }, d);
  const { informe: enviadoInforme, aviso } = clientes[0]!.contenido;
  assert.deepEqual({ asunto: vista.asunto, cuerpo: vista.cuerpo }, textoMensajeDelDia(enviadoInforme ?? null, aviso ?? null));
  assert.equal(vista.destinatario, clientes[0]!.destinatario);
});

test('"Ver mensaje" del informe al prestamista es el mismo correo que se envía; un aviso que ya no aplica no muestra nada', async () => {
  const { d, internos } = deps();
  const prestamista: PedidoMensaje = { origenes: ['informe_prestamista:2026-12-13'], clienteId: null, fecha: FECHA, canal: 'email', partes: ['informe_prestamista'], mes: null };
  const vista = await textoDelMensaje(d, prestamista, { config });
  assert.ok(vista.ok);
  await resolverPedidos('supervisor', 'aprobar', [prestamista], { config }, d);
  assert.deepEqual([vista.asunto, vista.cuerpo, vista.destinatario], [internos[0]!.asunto, internos[0]!.cuerpo, internos[0]!.destinatario]);
  const viejo = await textoDelMensaje(d, { ...amable, partes: ['firme'] }, { config });
  assert.equal(viejo.ok, false);
});

test('se envía el texto exacto que se mostró, aunque al aprobar el armado saliera distinto', async () => {
  const { d, internos } = deps();
  let version = 'primera';
  d.resumir = async (c) => ({ ...(await resumirCartera(c)), titular: `Titular ${version}` });
  const preparado = await prepararAgente('informe_prestamista', d, { config, canales: {} });
  version = 'segunda';
  const pedido: PedidoMensaje = { origenes: [preparado.items[0]!.id], clienteId: null, fecha: FECHA, canal: 'email', partes: ['informe_prestamista'], mes: null };
  const visto = await textoDelMensaje(d, pedido, { config });
  assert.ok(visto.ok && visto.cuerpo.includes('Titular primera'));
  await resolverPedidos('supervisor', 'aprobar', [pedido], { config }, d);
  assert.equal(internos[0]!.cuerpo, preparado.vistaPrevia!.cuerpo);
});

test('un mensaje a un comercio lleva en la solicitud el texto visto; al rechazar, el texto guardado se descarta', async () => {
  const { d, clientes } = deps();
  const visto = await textoDelMensaje(d, amable, { config });
  await resolverPedidos('supervisor', 'aprobar', [amable], { config }, d);
  assert.ok(visto.ok);
  assert.deepEqual(clientes[0]!.texto, { asunto: visto.asunto, cuerpo: visto.cuerpo, origenLineas: visto.origenLineas });

  const guardadoAntes = { asunto: 'Texto guardado', cuerpo: 'Lo que se aprobó.' };
  await d.textos.guardar(claveDeMensaje(amable), guardadoAntes);
  await resolverPedidos('supervisor', 'aprobar', [amable], { config }, d);
  assert.deepEqual(clientes[1]!.texto, guardadoAntes);
  await resolverPedidos('supervisor', 'rechazar', [amable], { config }, d);
  assert.equal(await d.textos.leer(claveDeMensaje(amable)), null);
});

/** Un modelo simulado: activo, y cada vez que redacta devuelve otro texto, para ver cuál se envía. */
function conIA(d: Dependencias): { pedidos: PedidoRedaccion[] } {
  const pedidos: PedidoRedaccion[] = [];
  d.redaccion = {
    activa: () => true,
    redactar: async (p) => {
      pedidos.push(p);
      return { asunto: 'Asunto', cuerpo: `Redactado por IA ${pedidos.length}`, conIA: true };
    },
  };
  return { pedidos };
}

test('D126: un texto de IA que nadie pudo ver no sale; visto, sale exactamente ese', async () => {
  const { d, clientes } = deps();
  const { pedidos } = conIA(d);
  const primero = await resolverPedidos('supervisor', 'aprobar', [amable], { config }, d);
  assert.ok(primero.ok && !primero.resultados[0]!.ok);
  assert.match((primero.resultados[0] as { error: string }).error, /Ver mensaje/);
  assert.equal(clientes.length, 0);
  const visto = await textoDelMensaje(d, amable, { config });
  assert.ok(visto.ok);
  const segundo = await resolverPedidos('supervisor', 'aprobar', [amable], { config }, d);
  assert.ok(segundo.ok && segundo.resultados[0]!.ok);
  assert.equal(clientes[0]!.texto.cuerpo, visto.cuerpo);
  assert.equal(pedidos.length, 1);
});

test('D126: al preparar la cobranza el texto queda listo para revisar y aprobar, redactado solo con la lista blanca', async () => {
  const { d, clientes } = deps();
  const { pedidos } = conIA(d);
  const r = await prepararAgente('cobranza', d, { config, canales: {} });
  assert.equal(pedidos.length, r.items.length);
  for (const p of pedidos) {
    assert.ok(p.para === 'cliente' && p.contenido.informe === undefined);
    assert.deepEqual(Object.keys(p.contenido), ['aviso']);
    assert.deepEqual(Object.keys(p.contenido.aviso!).sort(), [...CAMPOS_DEL_AVISO].sort());
  }
  const aprobado = await resolverPedidos('supervisor', 'aprobar', [amable], { config }, d);
  assert.ok(aprobado.ok && aprobado.resultados[0]!.ok);
  assert.match(clientes[0]!.texto.cuerpo, /^Redactado por IA/);
});

test('D125: con plantillas preparar la cobranza no guarda textos y aprobar sigue como antes', async () => {
  const { d } = deps();
  await prepararAgente('cobranza', d, { config, canales: {} });
  assert.equal(await d.textos.leer(claveDeMensaje(amable)), null);
  const r = await resolverPedidos('supervisor', 'aprobar', [amable], { config }, d);
  assert.ok(r.ok && r.resultados[0]!.ok);
});

test('D125: el resumen diario y la vista previa de cobranza pasan por la redacción, con el resumen interno solo para el analista', async () => {
  const { d, internos } = deps();
  const { pedidos } = conIA(d);
  const r = await entregarResumenDiario(d, { config });
  assert.equal(r.cuerpo, 'Redactado por IA 1');
  assert.equal(internos[0]!.cuerpo, r.cuerpo);
  assert.equal(pedidos[0]!.para, 'analista');
  const v = await vistaPreviaCobranza(d, { config });
  assert.ok(v.ejemplos.every((e) => e.cuerpo.startsWith('Redactado por IA')));
  assert.ok(pedidos.slice(1).every((p) => p.para === 'cliente'));
});
