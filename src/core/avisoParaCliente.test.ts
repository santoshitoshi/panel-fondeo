import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cargarCartera } from '../ui/datos/cargarCartera.ts';
import { CONFIGS_PREDETERMINADAS } from './agentes.ts';
import { armarAvisoParaCliente, avisoParaClienteDe, CAMPOS_DEL_AVISO, CONTACTO_COBRANZA_DEMO, textoAvisoCobranza, textoMensajeDelDia } from './avisoParaCliente.ts';
import { casosDeCobranza } from './cobranzaPreventiva.ts';
import { informeParaClienteDe, mesParaEnviar } from './informeParaCliente.ts';

/** Lo que el cliente nunca debe ver. "Atrasada" sí puede decirse: es SU cuota (D87). */
const PALABRAS_INTERNAS = /alerta|conciliaci|cobertura|renovaci|riesgo|atenci[óo]n|nota interna|estado|score|candidato/i;
/** Un aviso firme es respetuoso: nada de amenazas ni presión. */
const PALABRAS_DE_PRESION = /embarg|legal|demanda|judicial|multa|penaliz|cr[ée]dito|bur[óo]|consecuencia|amenaz|urgente|[úu]ltimo aviso|inmediat|obligad|exigimos|sanci/i;
// Con los valores predeterminados al 13 dic aparecen a la vez los tres pasos que le llegan al cliente (recordatorio, amable y firme).
const config = { ...CONFIGS_PREDETERMINADAS.cobranza, activo: true, diasAntes: 2 };

async function avisos() {
  const informe = await cargarCartera();
  const casos = casosDeCobranza(informe, config);
  return { informe, casos, avisos: casos.map((c) => avisoParaClienteDe(c, CONTACTO_COBRANZA_DEMO)) };
}

test('el aviso trae solo los campos de la lista blanca', async () => {
  const { avisos: lista } = await avisos();
  assert.ok(lista.length >= 5);
  for (const a of lista) assert.deepEqual(Object.keys(a).sort(), [...CAMPOS_DEL_AVISO].sort());
});

test('armarAvisoParaCliente copia campo por campo: una entrada con campos internos de más no los arrastra', async () => {
  const { casos } = await avisos();
  const sucio = { ...casos[0]!, alertas: ['caida_ventas'], estado: 'riesgo', cobertura: 0.4, renovacion: 'no', notaInterna: 'moroso' };
  const a = armarAvisoParaCliente(sucio, CONTACTO_COBRANZA_DEMO);
  assert.deepEqual(Object.keys(a).sort(), [...CAMPOS_DEL_AVISO].sort());
  assert.ok(!JSON.stringify(a).match(/caida_ventas|riesgo|moroso|renovacion|0\.4/));
});

test('cada aviso (JSON y texto) está limpio de lo interno y de otros comercios, y trae una forma de contacto', async () => {
  const { avisos: lista, informe } = await avisos();
  for (const a of lista) {
    const { asunto, cuerpo } = textoAvisoCobranza(a);
    const todo = `${JSON.stringify(a)}\n${asunto}\n${cuerpo}`;
    assert.ok(!PALABRAS_INTERNAS.test(todo), `${a.comercio}: ${todo.match(PALABRAS_INTERNAS)?.[0]}`);
    assert.ok(todo.includes(a.comercio));
    assert.ok(cuerpo.includes(CONTACTO_COBRANZA_DEMO.telefono) && cuerpo.includes(CONTACTO_COBRANZA_DEMO.correo), a.comercio);
    for (const otro of informe.clientes.filter((c) => c.nombre !== a.comercio)) assert.ok(!todo.includes(otro.nombre) && !todo.includes(otro.clienteId), `${a.comercio} menciona a ${otro.nombre}`);
  }
});

test('el tono es respetuoso en los tres pasos: ninguna amenaza ni presión, y se ofrece acordar el pago', async () => {
  const { avisos: lista } = await avisos();
  assert.deepEqual([...new Set(lista.map((a) => a.tipo))].sort(), ['amable', 'firme', 'recordatorio']);
  for (const a of lista) {
    const { cuerpo } = textoAvisoCobranza(a);
    assert.ok(!PALABRAS_DE_PRESION.test(cuerpo), `${a.tipo}: ${cuerpo.match(PALABRAS_DE_PRESION)?.[0]}`);
    assert.match(cuerpo, /acordar|coordinar|ayud/i, a.tipo);
  }
});

test('lo que dice cada paso: el recordatorio nombra la cuota y la fecha; el amable y el firme, lo atrasado', async () => {
  const { avisos: lista } = await avisos();
  const rec = textoAvisoCobranza(lista.find((a) => a.tipo === 'recordatorio')!).cuerpo;
  assert.match(rec, /\$450\.00/);
  assert.match(rec, /15 dic 2026/);
  const firme = lista.find((a) => a.tipo === 'firme')!;
  assert.ok(firme.atraso !== null && firme.atraso.cuotas === 2 && firme.atraso.dias === 13);
  assert.match(textoAvisoCobranza(firme).cuerpo, /2 cuotas/);
  assert.match(textoAvisoCobranza(firme).cuerpo, /13 días/);
});

test('mensaje del día: informe mensual y aviso en UN solo texto, con el contacto, sin lo interno y con un solo cierre', async () => {
  const { informe, avisos: lista } = await avisos();
  const aviso = lista.find((a) => a.tipo === 'amable')!;
  const cliente = informe.clientes.find((c) => c.nombre === aviso.comercio)!;
  const informeCliente = informeParaClienteDe(cliente, mesParaEnviar(cliente.meses)!);
  const m = textoMensajeDelDia(informeCliente, aviso);
  assert.ok(m.cuerpo.includes('Ventas') && m.cuerpo.includes('Saldo'));
  assert.ok(m.cuerpo.includes(CONTACTO_COBRANZA_DEMO.correo));
  assert.equal(m.cuerpo.match(/Gracias por confiar en nosotros\./g)?.length, 1);
  assert.ok(!PALABRAS_INTERNAS.test(m.cuerpo));
  assert.ok(!PALABRAS_DE_PRESION.test(m.cuerpo));
  // Solo informe o solo aviso: el mismo texto que cada uno arma por su lado.
  assert.equal(textoMensajeDelDia(informeCliente, null).cuerpo.includes('Gracias por confiar'), true);
  assert.equal(textoMensajeDelDia(null, aviso).cuerpo, textoAvisoCobranza(aviso).cuerpo);
});

test('en el mensaje combinado el saldo sale una sola vez, la del informe (con los tres pasos)', async () => {
  const { informe, avisos: lista } = await avisos();
  const veces = (texto: string) => texto.match(/Saldo de tu préstamo/g)?.length ?? 0;
  for (const aviso of lista) {
    const cliente = informe.clientes.find((c) => c.nombre === aviso.comercio)!;
    const informeCliente = informeParaClienteDe(cliente, mesParaEnviar(cliente.meses)!);
    assert.equal(veces(textoMensajeDelDia(informeCliente, aviso).cuerpo), 1, aviso.tipo);
    // Solo, el aviso lo sigue diciendo.
    assert.equal(veces(textoAvisoCobranza(aviso).cuerpo), 1, aviso.tipo);
  }
});

test('textoMensajeDelDia exige al menos una de las dos partes', () => {
  assert.throws(() => textoMensajeDelDia(null, null), RangeError);
});
