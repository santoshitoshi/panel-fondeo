import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIGS_PREDETERMINADAS } from '../../core/agentes.ts';
import { avisoParaClienteDe, CONTACTO_COBRANZA_DEMO } from '../../core/avisoParaCliente.ts';
import { casosDeCobranza, esAvisoAlAnalista } from '../../core/cobranzaPreventiva.ts';
import { informeParaClienteDe } from '../../core/informeParaCliente.ts';
import { borradorDe } from '../../core/redaccionMensajes.ts';
import { accionesDeHoy } from '../../core/resumenCartera.ts';
import { cargarCartera } from '../../ui/datos/cargarCartera.ts';
import { almacenEnMemoria } from '../almacen.ts';
import { crearProviders } from '../index.ts';
import type { PedidoRedaccion } from '../interfaces.ts';
import { redaccionClaude, type OpcionesRedaccionClaude } from './redaccionClaude.ts';

const cartera = await cargarCartera();
const config = { ...CONFIGS_PREDETERMINADAS.cobranza, activo: true };
const casos = casosDeCobranza(cartera, config);
const lavadero = cartera.clientes.find((c) => c.clienteId === 'c-lavadero-4')!;
const informe = informeParaClienteDe(lavadero, '2026-11');
const aviso = avisoParaClienteDe(casos.find((c) => c.clienteId === 'c-lavadero-4')!, CONTACTO_COBRANZA_DEMO);

const PEDIDOS: Record<string, PedidoRedaccion> = {
  'informe mensual': { para: 'cliente', destinatarioId: lavadero.clienteId, periodo: '2026-11', contenido: { informe } },
  cobranza: { para: 'cliente', destinatarioId: lavadero.clienteId, periodo: cartera.fechaCorte, contenido: { aviso } },
  'resumen diario': { para: 'analista', periodo: cartera.fechaCorte, resumen: { acciones: accionesDeHoy(cartera), avisosAlAnalista: casos.filter(esAvisoAlAnalista), fecha: cartera.fechaCorte } },
};

type Cuerpo = { model: string; system: string; messages: { content: string }[] };
const respuesta = (cuerpo: Cuerpo, cambiar: (texto: string) => string = (t) => `${t} Gracias.`): Response => {
  const b = JSON.parse(cuerpo.messages[0]!.content) as { titular: string; puntos: string[] };
  const r = { titular: cambiar(b.titular), puntos: b.puntos.map(cambiar), recomendacion: null };
  return Response.json({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(r) }] });
};

function preparar(simulado: (c: Cuerpo, init: RequestInit) => Promise<Response> = async (c) => respuesta(c), opciones: Partial<OpcionesRedaccionClaude> = {}) {
  const llamadas: { cuerpo: Cuerpo; crudo: string }[] = [];
  const motivos: string[] = [];
  const proveedor = redaccionClaude({
    apiKey: () => 'clave-de-prueba',
    fetch: async (_url, init) => {
      const cuerpo = JSON.parse(String(init!.body)) as Cuerpo;
      llamadas.push({ cuerpo, crudo: String(init!.body) });
      return simulado(cuerpo, init!);
    },
    registrar: (motivo) => motivos.push(motivo),
    almacen: almacenEnMemoria(),
    ...opciones,
  });
  return { proveedor, llamadas, motivos };
}

const FALLOS: [string, string, (c: Cuerpo, init: RequestInit) => Promise<Response>][] = [
  ['error HTTP', 'error_http', async () => new Response('no', { status: 529 })],
  ['sin red', 'error_de_red', async () => { throw new TypeError('fetch failed'); }],
  ['tarda demasiado', 'tiempo_agotado', (_c, init) => new Promise((_r, rechazar) => init.signal!.addEventListener('abort', () => rechazar(new Error('abort'))))],
  ['cifras cambiadas', 'cifras_distintas', async (c) => respuesta(c, (t) => t.replace(/\d/, '9999'))],
  ['cifra agregada', 'cifras_distintas', async (c) => respuesta(c, (t) => `${t} Te quedan 3 días.`)],
];

for (const [agente, pedido] of Object.entries(PEDIDOS)) {
  const b = borradorDe(pedido);

  test(`${agente}: respuesta correcta, texto de Claude marcado como IA y guardado una vez`, async () => {
    const { proveedor, llamadas, motivos } = preparar();
    const texto = await proveedor.redactar(pedido);
    assert.equal(texto.conIA, true);
    assert.equal(texto.asunto, b.plantilla.asunto);
    assert.ok(texto.cuerpo.includes(`${b.redaccion.titular} Gracias.`));
    assert.deepEqual(await proveedor.redactar(pedido), texto);
    assert.equal(llamadas.length, 1);
    assert.deepEqual(motivos, []);
    assert.equal(llamadas[0]!.cuerpo.model, 'claude-haiku-5-5');
  });

  for (const [nombre, motivo, simulado] of FALLOS) {
    test(`${agente}, ${nombre}: sale la plantilla y queda el motivo`, async () => {
      const { proveedor, motivos } = preparar(simulado, { timeoutMs: 20 });
      assert.deepEqual(await proveedor.redactar(pedido), b.plantilla);
      assert.deepEqual(motivos, [motivo]);
    });
  }

  test(`${agente}, sin clave: plantilla, sin llamar y sin contar como IA`, async () => {
    const { proveedor, llamadas } = preparar(undefined, { apiKey: () => '  ' });
    assert.equal(proveedor.activa(), false);
    assert.deepEqual(await proveedor.redactar(pedido), b.plantilla);
    assert.equal(llamadas.length, 0);
  });

  test(`${agente}: lo que viaja es solo el borrador de la lista blanca`, async () => {
    const { proveedor, llamadas } = preparar();
    await proveedor.redactar(pedido);
    assert.deepEqual(JSON.parse(llamadas[0]!.cuerpo.messages[0]!.content), b.redaccion);
    const viaja = llamadas[0]!.cuerpo.messages[0]!.content;
    for (const linea of [b.redaccion.titular, ...b.redaccion.puntos]) assert.ok(b.plantilla.cuerpo.split('\n').includes(linea));
    assert.ok(!viaja.includes(CONTACTO_COBRANZA_DEMO.telefono) && !viaja.includes(CONTACTO_COBRANZA_DEMO.correo));
    if (pedido.para === 'cliente') {
      assert.doesNotMatch(viaja, /alerta|conciliaci|cobertura|renovaci|riesgo|candidato|score/i);
      for (const c of cartera.clientes) if (c.clienteId !== pedido.destinatarioId) assert.ok(!llamadas[0]!.crudo.includes(c.nombre), c.nombre);
    }
  });
}

test('campos internos colados en el contenido del cliente no llegan a Claude', async () => {
  const { proveedor, llamadas } = preparar();
  const sucio = { ...informe, estado: 'riesgo', alertas: ['SECRETO-ALERTA'], notas: 'SECRETO-NOTA' };
  await proveedor.redactar({ para: 'cliente', destinatarioId: lavadero.clienteId, periodo: '2026-11', contenido: { informe: sucio, aviso: { ...aviso, ...{ interno: 'SECRETO-AVISO' } } } });
  assert.doesNotMatch(llamadas[0]!.crudo, /SECRETO|riesgo/);
});

test('las instrucciones son propias de cada agente y de cada escalón', async () => {
  const sistema = async (pedido: PedidoRedaccion) => {
    const { proveedor, llamadas } = preparar();
    await proveedor.redactar(pedido);
    return llamadas[0]!.cuerpo.system;
  };
  const todas = await Promise.all(Object.values(PEDIDOS).map(sistema));
  assert.equal(new Set(todas).size, 3);
  for (const paso of ['recordatorio', 'amable', 'firme'] as const) {
    const otro = { ...aviso, tipo: paso };
    assert.match(await sistema({ para: 'cliente', destinatarioId: 'x', periodo: 'p', contenido: { aviso: otro } }), /Nunca amenaces/);
  }
});

test('los providers: sin configurar, plantillas; con PROVIDERS=claude y sin clave, también y sin IA', async () => {
  const pedido = PEDIDOS.cobranza!;
  for (const modo of ['mock', 'claude']) {
    const { redaccion } = crearProviders(modo);
    assert.equal(redaccion.activa(), false);
    assert.deepEqual(await redaccion.redactar(pedido), borradorDe(pedido).plantilla);
  }
});
