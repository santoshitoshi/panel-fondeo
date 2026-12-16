import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cargarCartera, destinatariosDe } from '../ui/datos/cargarCartera.ts';
import { enviosSimulados } from '../providers/mock/envios.ts';
import { CONFIG_PREDETERMINADA, agregarEnviado, agregarPendiente, type Guardado } from './envios.ts';
import {
  aprobarTodos, armarSolicitudesDeEnvio, filasCentral, ordenarFilasCentral, pendientesDeAprobacion, registrarEnviados, registrarPendientes, resumenCentral, simularEnvioDelMes, textoResultadoSimulacion, type ComercioEnvio, type Contacto,
} from './centralEnvios.ts';
import { CAMPOS_DEL_INFORME_PARA_CLIENTE, mesParaEnviar, textoParaCliente } from './informeParaCliente.ts';

/** Todo lo que el cliente nunca debe ver: estado, alertas, conciliación, cobertura, renovación y notas internas. */
const PALABRAS_INTERNAS = /alerta|conciliaci|cobertura|renovaci|riesgo|atenci[óo]n|atrasad|nota interna|estado|saldoAlCierre|candidato/i;

const FECHA = '2026-12-13';
const activo = (extra: Partial<Guardado['config']> = {}): Guardado => ({ config: { ...CONFIG_PREDETERMINADA, activo: true, ...extra }, historial: [] });
const comercios: ComercioEnvio[] = [
  { clienteId: 'a', nombre: 'Uno', mes: '2026-11' },
  { clienteId: 'b', nombre: 'Dos', mes: '2026-11' },
  { clienteId: 'c', nombre: 'Tres', mes: '2026-11' },
  { clienteId: 'd', nombre: 'Cuatro', mes: null },
];
const contactos: Record<string, Contacto> = Object.fromEntries(comercios.map((c) => [c.clienteId, { email: `${c.clienteId}@x.example`, whatsapp: `+1 787-555-01${c.clienteId.charCodeAt(0)}` }]));

test('filasCentral: cada comercio con su estado del mes (inactivo, sin enviar, pendiente, enviado, sin datos)', () => {
  const guardados = {
    a: activo({ requiereAprobacion: true }),
    b: agregarPendiente(activo(), { mes: '2026-11', canal: 'email', destinatario: 'b@x.example', fecha: FECHA }, '2026-11-email'),
    c: agregarEnviado(activo(), { mes: '2026-11', canal: 'email', destinatario: 'c@x.example', fecha: FECHA }, '2026-11-email'),
  };
  const filas = filasCentral(comercios, guardados);
  assert.deepEqual(filas.map((f) => [f.clienteId, f.estado]), [['a', 'sin_enviar'], ['b', 'pendiente'], ['c', 'enviado'], ['d', 'inactivo']]);
  // Sin guardado un comercio está inactivo; un comercio sin mes con datos y con envío activo queda "sin datos".
  assert.equal(filasCentral([comercios[3]!], { d: activo() })[0]!.estado, 'sin_datos');
});

test('filasCentral: la entrada de otro mes o de otro canal no cuenta para el estado del mes', () => {
  const viejo = agregarEnviado(activo(), { mes: '2026-10', canal: 'email', destinatario: 'a@x.example', fecha: '2026-11-01' }, '2026-10-email');
  const otroCanal = agregarEnviado(activo({ canal: 'whatsapp' }), { mes: '2026-11', canal: 'email', destinatario: 'a@x.example', fecha: FECHA }, '2026-11-email');
  assert.equal(filasCentral([comercios[0]!], { a: viejo })[0]!.estado, 'sin_enviar');
  assert.equal(filasCentral([comercios[0]!], { a: otroCanal })[0]!.estado, 'sin_enviar');
});

test('resumenCentral: cuenta activos, sin enviar, pendientes y enviados', () => {
  const guardados = {
    a: activo(),
    b: agregarPendiente(activo(), { mes: '2026-11', canal: 'email', destinatario: 'b', fecha: FECHA }, '2026-11-email'),
    c: agregarEnviado(activo(), { mes: '2026-11', canal: 'email', destinatario: 'c', fecha: FECHA }, '2026-11-email'),
  };
  assert.deepEqual(resumenCentral(filasCentral(comercios, guardados)), { comercios: 4, activos: 3, sinEnviar: 1, pendientes: 1, enviados: 1 });
});

test('simularEnvioDelMes: con aprobación deja pendiente; sin aprobación pide enviar; omite inactivos, sin datos y los que ya tienen envío', () => {
  const guardados = {
    a: activo({ requiereAprobacion: true }),
    b: activo({ requiereAprobacion: false, canal: 'whatsapp' }),
    c: agregarEnviado(activo(), { mes: '2026-11', canal: 'email', destinatario: 'c', fecha: FECHA }, '2026-11-email'),
    d: activo(),
  };
  const r = simularEnvioDelMes(comercios, guardados, contactos, FECHA);
  assert.deepEqual(r.resultado, { pendientes: 1, aEnviar: 1, yaTenian: 1, sinDatos: 1, inactivos: 0 });
  assert.deepEqual(r.enviar, [{ clienteId: 'b', mes: '2026-11', canal: 'whatsapp' }]);
  assert.deepEqual(r.guardados.a!.historial, [{ id: '2026-11-email', mes: '2026-11', canal: 'email', destinatario: 'a@x.example', estado: 'pendiente_aprobacion', fecha: FECHA }]);
  assert.deepEqual(r.guardados.b!.historial, []); // todavía no se envió: lo registra quien confirme el envío
  assert.equal(r.guardados.c, guardados.c);
});

test('simularEnvioDelMes: repetirlo no duplica nada', () => {
  const guardados = { a: activo(), b: activo() };
  const una = simularEnvioDelMes(comercios, guardados, contactos, FECHA);
  const dos = simularEnvioDelMes(comercios, una.guardados, contactos, FECHA);
  assert.deepEqual(dos.guardados, una.guardados);
  assert.equal(dos.resultado.pendientes, 0);
  assert.equal(dos.resultado.yaTenian, 2);
});

test('simularEnvioDelMes: un comercio sin guardado cuenta como inactivo', () => {
  const r = simularEnvioDelMes(comercios, {}, contactos, FECHA);
  assert.equal(r.resultado.inactivos, 4);
  assert.deepEqual(r.enviar, []);
});

test('pendientesDeAprobacion y aprobarTodos: solo pasan a enviados los que el servidor confirmó', () => {
  const pendiente = (id: string) => agregarPendiente(activo(), { mes: '2026-11', canal: 'email', destinatario: `${id}@x.example`, fecha: '2026-12-01' }, '2026-11-email');
  const guardados = { a: pendiente('a'), b: pendiente('b'), c: activo() };
  const pend = pendientesDeAprobacion(comercios, guardados);
  assert.deepEqual(pend, [{ clienteId: 'a', mes: '2026-11', canal: 'email' }, { clienteId: 'b', mes: '2026-11', canal: 'email' }]);
  const despues = aprobarTodos(guardados, [pend[0]!], FECHA);
  assert.equal(despues.a!.historial[0]!.estado, 'enviado_simulado');
  assert.equal(despues.a!.historial[0]!.fecha, FECHA);
  assert.equal(despues.b!.historial[0]!.estado, 'pendiente_aprobacion');
  assert.equal(pendientesDeAprobacion(comercios, despues).length, 1);
});

// --- Cada cliente recibe solo lo suyo (D63, D68) ------------------------------------------------------------------

test('envío masivo: ninguna solicitud lleva datos de otro comercio ni datos internos (los 32 comercios)', async () => {
  const { clientes } = await cargarCartera();
  const contactosReales = await destinatariosDe(clientes.map((c) => c.clienteId));
  const pedidos = clientes.map((c) => ({ clienteId: c.clienteId, mes: mesParaEnviar(c.meses)!, canal: 'email' as const })).reverse(); // al revés: el orden no importa
  const resultado = armarSolicitudesDeEnvio(clientes, pedidos, contactosReales);
  assert.equal(resultado.length, 32);

  for (const r of resultado) {
    assert.ok(r.ok, `${r.pedido.clienteId}: ${r.ok ? '' : r.error}`);
    const propio = clientes.find((c) => c.clienteId === r.pedido.clienteId)!;
    const s = r.solicitud;
    assert.equal(s.clienteId, propio.clienteId);
    assert.equal(s.contenido.informe!.comercio, propio.nombre);
    assert.equal(s.destinatario, contactosReales[propio.clienteId]!.email);
    assert.deepEqual(Object.keys(s).sort(), ['canal', 'clienteId', 'contenido', 'destinatario', 'texto']);
    assert.deepEqual(s.texto, textoParaCliente(s.contenido.informe!));
    assert.deepEqual(Object.keys(s.contenido), ['informe']); // la Central solo manda el informe mensual: sin aviso de cobranza
    assert.deepEqual(Object.keys(s.contenido.informe!).sort(), [...CAMPOS_DEL_INFORME_PARA_CLIENTE].sort());

    const json = JSON.stringify(s);
    const mensaje = textoParaCliente(s.contenido.informe!);
    for (const otro of clientes) {
      if (otro.clienteId === propio.clienteId) continue;
      assert.ok(!json.includes(otro.nombre), `${propio.nombre}: lleva el nombre de ${otro.nombre}`);
      assert.ok(!mensaje.cuerpo.includes(otro.nombre) && !mensaje.asunto.includes(otro.nombre));
      assert.ok(!json.includes(`"${otro.clienteId}"`), `${propio.nombre}: lleva el id de ${otro.clienteId}`);
      assert.ok(!json.includes(contactosReales[otro.clienteId]!.email) && !json.includes(contactosReales[otro.clienteId]!.whatsapp));
    }
    assert.ok(!PALABRAS_INTERNAS.test(JSON.stringify(s.contenido.informe!)), `${propio.nombre}: datos internos en el informe`);
    assert.ok(!PALABRAS_INTERNAS.test(`${mensaje.asunto}\n${mensaje.cuerpo}`), `${propio.nombre}: datos internos en el mensaje`);
    // Los números son los de ese comercio, no los de otro.
    const mes = propio.meses.find((m) => m.mes === s.contenido.informe!.mes)!;
    assert.equal(s.contenido.informe!.ventas.total, mes.total);
    assert.equal(s.contenido.informe!.saldo, propio.estadoPrestamo.saldo);
  }
});

test('envío masivo: el canal de envío simulado recibe cada solicitud y responde solo por ese comercio', async () => {
  const { clientes } = await cargarCartera();
  const contactosReales = await destinatariosDe(clientes.map((c) => c.clienteId));
  const pedidos = clientes.map((c) => ({ clienteId: c.clienteId, mes: mesParaEnviar(c.meses)!, canal: 'whatsapp' as const }));
  for (const r of armarSolicitudesDeEnvio(clientes, pedidos, contactosReales)) {
    assert.ok(r.ok);
    assert.equal(r.solicitud.destinatario, contactosReales[r.pedido.clienteId]!.whatsapp);
    assert.deepEqual(await enviosSimulados.enviar(r.solicitud), { estado: 'enviado_simulado', fecha: r.solicitud.contenido.informe!.alCorte });
  }
});

test('envío masivo: un comercio que no existe, un mes sin datos, un canal inválido o sin contacto dan error y no arman nada', async () => {
  const { clientes } = await cargarCartera();
  const c = clientes[0]!;
  const mes = mesParaEnviar(c.meses)!;
  const contactosReales = await destinatariosDe([c.clienteId]);
  const r = armarSolicitudesDeEnvio(clientes, [
    { clienteId: 'no-existe', mes, canal: 'email' },
    { clienteId: c.clienteId, mes: '1999-01', canal: 'email' },
    { clienteId: c.clienteId, mes, canal: 'sms' as never },
    { clienteId: clientes[1]!.clienteId, mes: mesParaEnviar(clientes[1]!.meses)!, canal: 'email' }, // sin contacto cargado
  ], contactosReales);
  assert.deepEqual(r.map((x) => x.ok), [false, false, false, false]);
});

test('registrarEnviados: anota solo los confirmados, con su fecha y su destinatario, y no repite', () => {
  const guardados = { a: activo(), b: activo() };
  const una = registrarEnviados(guardados, [{ clienteId: 'a', mes: '2026-11', canal: 'email', fecha: FECHA }], contactos);
  assert.deepEqual(una.a!.historial, [{ id: '2026-11-email', mes: '2026-11', canal: 'email', destinatario: 'a@x.example', estado: 'enviado_simulado', fecha: FECHA }]);
  assert.deepEqual(una.b!.historial, []);
  const dos = registrarEnviados(una, [{ clienteId: 'a', mes: '2026-11', canal: 'email', fecha: '2026-12-20' }], contactos);
  assert.equal(dos.a!.historial.length, 1);
  assert.equal(dos.a!.historial[0]!.fecha, FECHA);
});

test('ordenarFilasCentral: pendientes primero, inactivos al final, sin perder el orden dentro de cada grupo', () => {
  const guardados = {
    a: activo(),
    b: agregarPendiente(activo(), { mes: '2026-11', canal: 'email', destinatario: 'b', fecha: FECHA }, '2026-11-email'),
    c: agregarEnviado(activo(), { mes: '2026-11', canal: 'email', destinatario: 'c', fecha: FECHA }, '2026-11-email'),
  };
  assert.deepEqual(ordenarFilasCentral(filasCentral(comercios, guardados)).map((f) => f.clienteId), ['b', 'a', 'c', 'd']);
});

test('textoResultadoSimulacion: dice qué pasó con cada grupo y avisa cuando no hay nada activo', () => {
  assert.equal(
    textoResultadoSimulacion({ pendientes: 3, aEnviar: 2, yaTenian: 1, sinDatos: 0, inactivos: 10 }, 2),
    '3 pendientes de aprobación · 2 enviados (simulado) · 1 ya tenía el envío del mes.',
  );
  assert.equal(textoResultadoSimulacion({ pendientes: 1, aEnviar: 0, yaTenian: 0, sinDatos: 0, inactivos: 0 }, 0), '1 pendiente de aprobación.');
  assert.match(textoResultadoSimulacion({ pendientes: 0, aEnviar: 2, yaTenian: 0, sinDatos: 0, inactivos: 0 }, 1), /1 sin poder enviar/);
  assert.equal(textoResultadoSimulacion({ pendientes: 0, aEnviar: 0, yaTenian: 0, sinDatos: 0, inactivos: 16 }, 0), 'No hay envíos activos: activa al menos un comercio.');
});

test('D71: simularEnvioDelMes con forzarAprobacion deja todo pendiente aunque la configuración no pida aprobación, y no pide enviar nada', () => {
  const guardados = { a: activo({ requiereAprobacion: false }), b: activo({ requiereAprobacion: false, canal: 'whatsapp' }) };
  const r = simularEnvioDelMes(comercios, guardados, contactos, FECHA, true);
  assert.deepEqual(r.enviar, []);
  assert.equal(r.resultado.aEnviar, 0);
  assert.equal(r.resultado.pendientes, 2);
  assert.equal(r.guardados.a!.historial[0]!.estado, 'pendiente_aprobacion');
  assert.equal(r.guardados.b!.historial[0]!.estado, 'pendiente_aprobacion');
});

test('D71: registrarPendientes deja Pendiente de aprobación lo que el servidor no envió, sin duplicar', () => {
  const pedidos = [{ clienteId: 'a', mes: '2026-11', canal: 'email' as const }];
  const una = registrarPendientes({ a: activo({ requiereAprobacion: false }) }, pedidos, contactos, FECHA);
  assert.equal(una.a!.historial[0]!.estado, 'pendiente_aprobacion');
  assert.equal(una.a!.historial[0]!.destinatario, 'a@x.example');
  assert.equal(registrarPendientes(una, pedidos, contactos, FECHA).a!.historial.length, 1);
});

test('simular el envío del mes anota quién preparó cada pendiente (y sin dato no se inventa)', async () => {
  const informe = await cargarCartera();
  const contactos = await destinatariosDe(informe.clientes.map((c) => c.clienteId));
  const mes = mesParaEnviar(informe.clientes[0]!.meses)!;
  const comercios: ComercioEnvio[] = [{ clienteId: informe.clientes[0]!.clienteId, nombre: 'Uno', mes }];
  const g = { [comercios[0]!.clienteId]: { config: { ...CONFIG_PREDETERMINADA, activo: true }, historial: [] } };
  const ana = { usuario: 'analista', rol: 'analista' } as const;
  const con = simularEnvioDelMes(comercios, g, contactos, FECHA, false, ana);
  assert.deepEqual(con.guardados[comercios[0]!.clienteId]!.historial[0]!.preparadoPor, ana);
  const sin = simularEnvioDelMes(comercios, g, contactos, FECHA);
  assert.ok(!('preparadoPor' in sin.guardados[comercios[0]!.clienteId]!.historial[0]!));
  const pend = registrarPendientes(g, [{ clienteId: comercios[0]!.clienteId, mes, canal: 'email' }], contactos, FECHA, ana);
  assert.deepEqual(pend[comercios[0]!.clienteId]!.historial[0]!.preparadoPor, ana);
});
