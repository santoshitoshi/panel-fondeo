import { test } from 'node:test';
import assert from 'node:assert/strict';
import { redactarAnalisisDemo } from '../../core/analisisDemo.ts';
import { redactarResumenCarteraDemo } from '../../core/resumenCartera.ts';
import { cargarCartera } from '../../ui/datos/cargarCartera.ts';
import { almacenEnMemoria } from '../almacen.ts';
import { crearProviders } from '../index.ts';
import { analisisClaude, type OpcionesClaude } from './analisisClaude.ts';

const cartera = await cargarCartera();
const informe = cartera.clientes.find((c) => c.clienteId === 'c-salon')!;
const mes = '2026-11';
const demo = redactarAnalisisDemo(informe, mes);

type Cuerpo = { model: string; max_tokens: number; system: string; messages: { content: string }[]; output_config: unknown };
type Llamada = { url: string; init: RequestInit; cuerpo: Cuerpo };

/** El borrador que recibió el modelo, reescrito con `cambiar` (por defecto, con las mismas cifras). */
const respuesta = (cuerpo: Cuerpo, cambiar: (texto: string) => string = (t) => `Dicho de otra forma: ${t}`): Response => {
  const b = JSON.parse(cuerpo.messages[0]!.content) as { titular: string; puntos: string[]; recomendacion: string | null };
  const r = { titular: cambiar(b.titular), puntos: b.puntos.map(cambiar), recomendacion: b.recomendacion === null ? null : cambiar(b.recomendacion) };
  return Response.json({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify(r) }] });
};

function preparar(simulado: (l: Llamada) => Promise<Response> = async (l) => respuesta(l.cuerpo), opciones: Partial<OpcionesClaude> = {}) {
  const llamadas: Llamada[] = [];
  const motivos: string[] = [];
  const proveedor = analisisClaude({
    apiKey: () => 'clave-de-prueba',
    fetch: async (url, init) => {
      const l = { url: String(url), init: init!, cuerpo: JSON.parse(String(init!.body)) as Cuerpo };
      llamadas.push(l);
      return simulado(l);
    },
    registrar: (motivo) => motivos.push(motivo),
    almacen: almacenEnMemoria(),
    ...opciones,
  });
  return { proveedor, llamadas, motivos };
}

test('respuesta correcta: usa el texto de Claude y las cifras, claves y tonos de core', async () => {
  const { proveedor, llamadas, motivos } = preparar();
  const a = await proveedor.analizarMes(informe, mes);
  assert.equal(a.titular, `Dicho de otra forma: ${demo.titular}`);
  assert.equal(a.recomendacion.texto, `Dicho de otra forma: ${demo.recomendacion.texto}`);
  assert.equal(a.recomendacion.estado, demo.recomendacion.estado);
  assert.deepEqual(a.puntos.map((p) => [p.tema, p.clave]), demo.puntos.map((p) => [p.tema, p.clave]));
  assert.deepEqual(a.origen, { tipo: 'claude', etiqueta: 'Análisis generado con IA' });
  assert.deepEqual(motivos, []);

  const l = llamadas[0]!;
  assert.equal(l.url, 'https://api.anthropic.com/v1/messages');
  const h = new Headers(l.init.headers);
  assert.equal(h.get('x-api-key'), 'clave-de-prueba');
  assert.equal(h.get('anthropic-version'), '2026-10-21');
  assert.equal(l.cuerpo.model, 'claude-haiku-5-5');
  // Solo viajan los borradores: ni el nombre ni el id del comercio.
  assert.ok(!String(l.init.body).includes(informe.clienteId) && !String(l.init.body).includes(informe.nombre));
});

test('resumen de la cartera: Claude redacta titular y puntos; riesgos, acciones y proyecciones salen de core', async () => {
  const { proveedor } = preparar();
  const r = await proveedor.resumirCartera(cartera);
  const base = redactarResumenCarteraDemo(cartera);
  assert.equal(r.titular, `Dicho de otra forma: ${base.titular}`);
  assert.equal(r.origen.tipo, 'claude');
  assert.deepEqual([r.riesgos, r.acciones, r.proyecciones, r.cobranza], [base.riesgos, base.acciones, base.proyecciones, base.cobranza]);
});

test('sin clave: análisis de demostración, sin llamar a la red, y queda el motivo', async () => {
  for (const clave of [undefined, '   ']) {
    const { proveedor, llamadas, motivos } = preparar(undefined, { apiKey: () => clave });
    assert.deepEqual(await proveedor.analizarMes(informe, mes), demo);
    assert.equal(llamadas.length, 0);
    assert.deepEqual(motivos, ['sin_clave']);
  }
});

const FALLOS: [string, string, (l: Llamada) => Promise<Response>][] = [
  ['error de red', 'error_de_red', async () => { throw new TypeError('fetch failed'); }],
  ['HTTP 529', 'error_http', async () => new Response('{}', { status: 529 })],
  ['negativa del modelo', 'respuesta_incompleta', async () => Response.json({ stop_reason: 'refusal', content: [] })],
  ['respuesta cortada', 'respuesta_incompleta', async () => Response.json({ stop_reason: 'max_tokens', content: [{ type: 'text', text: '{' }] })],
  ['JSON roto', 'respuesta_invalida', async () => Response.json({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'hola' }] })],
  ['cuerpo que no es JSON', 'respuesta_invalida', async () => new Response('<html>')],
  ['cifras inventadas', 'cifras_distintas', async (l) => respuesta(l.cuerpo, (t) => `${t} Debe $999,999.00.`)],
];

for (const [nombre, motivo, simulado] of FALLOS) {
  test(`${nombre}: análisis de demostración y motivo ${motivo}`, async () => {
    const { proveedor, motivos } = preparar(simulado);
    assert.deepEqual(await proveedor.analizarMes(informe, mes), demo);
    assert.deepEqual(motivos, [motivo]);
  });
}

test('tiempo agotado: corta el pedido, devuelve la demostración y registra el motivo', async () => {
  let cortado = false;
  const { proveedor, motivos } = preparar(
    (l) => new Promise((_, rechazar) => l.init.signal!.addEventListener('abort', () => { cortado = true; rechazar(new DOMException('abortado', 'AbortError')); })),
    { timeoutMs: 20 },
  );
  assert.deepEqual(await proveedor.analizarMes(informe, mes), demo);
  assert.ok(cortado);
  assert.deepEqual(motivos, ['tiempo_agotado']);
});

test('se genera una vez: pedidos repetidos y simultáneos, y otra instancia con el mismo almacén, no vuelven a llamar', async () => {
  const almacen = almacenEnMemoria();
  const uno = preparar(undefined, { almacen });
  const [a, b] = await Promise.all([uno.proveedor.analizarMes(informe, mes), uno.proveedor.analizarMes(informe, mes)]);
  const c = await uno.proveedor.analizarMes(informe, mes);
  assert.equal(uno.llamadas.length, 1);
  assert.deepEqual([b, c], [a, a]);
  const otro = preparar(undefined, { almacen });
  assert.deepEqual(await otro.proveedor.analizarMes(informe, mes), a);
  assert.equal(otro.llamadas.length, 0);
  await otro.proveedor.analizarMes(informe, '2026-10'); // otro período
  assert.equal(otro.llamadas.length, 1);
});

test('un fallo no se guarda para siempre: se recuerda unos minutos (pantalla y PDF coinciden) y después se reintenta', async () => {
  let ahora = 0;
  let falla = true;
  const { proveedor, llamadas } = preparar(async (l) => {
    if (falla) throw new TypeError('sin red');
    return respuesta(l.cuerpo);
  }, { ahora: () => ahora });
  await proveedor.analizarMes(informe, mes);
  falla = false;
  assert.equal((await proveedor.analizarMes(informe, mes)).origen.tipo, 'demo');
  assert.equal(llamadas.length, 1);
  ahora = 5 * 60_000 + 1;
  assert.equal((await proveedor.analizarMes(informe, mes)).origen.tipo, 'claude');
});

test('un almacén que falla no rompe el análisis', async () => {
  const roto = { leer: async () => { throw new Error('disco'); }, guardar: async () => { throw new Error('disco'); }, borrar: async () => {} };
  const { proveedor } = preparar(undefined, { almacen: roto });
  assert.equal((await proveedor.analizarMes(informe, mes)).origen.tipo, 'claude');
});

test("crearProviders('claude') cambia solo el análisis (y dónde se guardan los textos); sin clave responde la demostración", async () => {
  const claude = crearProviders('claude');
  const mock = crearProviders('mock');
  assert.equal(claude.envios, mock.envios);
  assert.equal(claude.clientes, mock.clientes);
  assert.equal(crearProviders('claude').analisis, claude.analisis);
  const aviso = console.warn;
  console.warn = () => {};
  try {
    assert.equal((await claude.analisis.analizarMes(informe, mes)).origen.tipo, 'demo');
  } finally {
    console.warn = aviso;
  }
});

test('la red está bloqueada en los tests', async () => {
  await assert.rejects(fetch('https://api.anthropic.com/v1/messages'), /no pueden usar la red/);
});
