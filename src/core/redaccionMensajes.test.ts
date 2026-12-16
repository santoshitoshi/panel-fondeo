import { test } from 'node:test';
import assert from 'node:assert/strict';
import { armarAvisoParaCliente, CONTACTO_COBRANZA_DEMO, textoMensajeDelDia } from './avisoParaCliente.ts';
import { CIERRE_CLIENTE } from './informeParaCliente.ts';
import { borradorDe, redaccionDePlantilla } from './redaccionMensajes.ts';
import { leerTextoMensaje, lineasDe } from './textoAprobado.ts';

const aviso = armarAvisoParaCliente(
  { nombre: 'Lavadero Sol', paso: 'firme', alCorte: '2026-12-13', diasAtraso: 9, cuotasAtrasadas: 2, montoAtrasado: 40_000, cuota: { fecha: '2026-12-04', monto: 20_000 }, diasParaVencer: null, saldo: 500_000 },
  CONTACTO_COBRANZA_DEMO,
);
const pedido = { para: 'cliente', destinatarioId: 'c-x', periodo: '2026-12-13', contenido: { aviso } } as const;
const huecos = { saludo: 'Saludo.', transicion: 'Transición.', despedida: 'Despedida.' };

const delTipo = (texto: ReturnType<typeof borradorDe>['plantilla'], origen: string) => lineasDe(texto).filter((l) => l.origen === origen).map((l) => l.texto);

test('la plantilla es la de hoy, con sus hechos marcados y sin IA', async () => {
  const b = borradorDe(pedido);
  const base = textoMensajeDelDia(null, aviso);
  assert.equal(b.plantilla.cuerpo, base.cuerpo);
  assert.equal(b.plantilla.asunto, base.asunto);
  assert.equal(b.plantilla.conIA, undefined);
  assert.deepEqual(await redaccionDePlantilla.redactar(pedido), b.plantilla);
  assert.equal(redaccionDePlantilla.activa(), false);
  const datos = delTipo(b.plantilla, 'datos').join('\n');
  assert.ok(datos.includes('$200.00') && datos.includes('$5,000.00'));
  assert.ok(delTipo(b.plantilla, 'fijo').includes('Queremos ayudarte a ponerte al día.'));
  assert.ok(!datos.includes(CIERRE_CLIENTE) && !datos.includes(CONTACTO_COBRANZA_DEMO.correo));
});

test('con huecos redactados los hechos quedan idénticos y en orden, y lo de IA marcado aparte', () => {
  const b = borradorDe(pedido);
  const texto = b.armar(huecos);
  assert.equal(texto.conIA, true);
  assert.deepEqual(delTipo(texto, 'datos'), delTipo(b.plantilla, 'datos'));
  assert.deepEqual(delTipo(texto, 'ia'), ['Saludo.', 'Transición.', 'Despedida.']);
  const lineas = texto.cuerpo.split('\n');
  assert.equal(lineas[1], 'Saludo.');
  assert.ok(lineas.indexOf('Despedida.') < lineas.findIndex((l) => l.includes(CONTACTO_COBRANZA_DEMO.correo)));
  assert.equal(lineas.at(-1), CIERRE_CLIENTE);
});

test('en el resumen del analista la despedida va al final', () => {
  const b = borradorDe({ para: 'analista', periodo: '2026-12-13', resumen: { acciones: [], avisosAlAnalista: [], fecha: '2026-12-13' } });
  assert.equal(b.armar(huecos).cuerpo.split('\n').at(-1), 'Despedida.');
});

test('lo guardado conserva el origen de cada línea', () => {
  const texto = borradorDe(pedido).armar(huecos);
  assert.deepEqual(leerTextoMensaje(JSON.parse(JSON.stringify(texto))), texto);
  assert.deepEqual(lineasDe({ cuerpo: 'a\nb', origenLineas: ['ia'] }).map((l) => l.origen), ['fijo', 'fijo']);
});
