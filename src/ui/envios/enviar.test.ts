import { test } from 'node:test';
import assert from 'node:assert/strict';
import { claveDeMensaje } from '../../core/textoAprobado.ts';
import { informeParaClienteDe, textoParaCliente } from '../../core/informeParaCliente.ts';
import { redaccionDePlantilla } from '../../core/redaccionMensajes.ts';
import { almacenEnMemoria } from '../../providers/almacen.ts';
import type { RedaccionProvider, SolicitudEnvio } from '../../providers/interfaces.ts';
import { cargarCartera } from '../datos/cargarCartera.ts';
import { enviarInformeAlCliente, textoParaRevisar, type DepsEnvio } from './enviar.ts';

const cliente = (await cargarCartera()).clientes.find((c) => c.clienteId === 'c-salon')!;
const informe = informeParaClienteDe(cliente, '2026-11');
const pedido = { clienteId: 'c-salon', mes: '2026-11', canal: 'email', destinatario: 'x@salon.example', informe } as const;

function deps(redaccion: RedaccionProvider = redaccionDePlantilla) {
  const enviados: SolicitudEnvio[] = [];
  const d: DepsEnvio = { redaccion, textos: almacenEnMemoria(), enviar: async (s) => { enviados.push(s); return { estado: 'enviado_simulado', fecha: informe.alCorte }; } };
  return { d, enviados };
}

let n = 0;
const modelo: RedaccionProvider = { activa: () => true, redactar: async () => ({ asunto: 'Asunto', cuerpo: `IA ${++n}`, conIA: true }) };

test('con plantillas, el envío directo y el aprobado salen como hoy', async () => {
  for (const esAprobacion of [true, false]) {
    const { d, enviados } = deps();
    assert.deepEqual(await enviarInformeAlCliente(d, pedido, esAprobacion), { ok: true, fecha: informe.alCorte });
    assert.equal(enviados[0]!.texto.cuerpo, textoParaCliente(informe).cuerpo);
    assert.equal(await textoParaRevisar(d, pedido), null);
  }
});

test('D126: con IA, el envío directo queda pendiente y no llama al canal', async () => {
  const { d, enviados } = deps(modelo);
  assert.deepEqual(await enviarInformeAlCliente(d, pedido, false), { ok: true, pendiente: true });
  assert.equal(enviados.length, 0);
});

test('D126: aprobar sin haberlo visto no envía; visto, sale ese texto, por cualquiera de los dos canales', async () => {
  const { d, enviados } = deps(modelo);
  const sinVer = await enviarInformeAlCliente(deps(modelo).d, pedido, true);
  assert.equal(sinVer.ok, false);
  const visto = await textoParaRevisar(d, pedido);
  for (const canal of ['email', 'whatsapp'] as const) {
    assert.ok((await enviarInformeAlCliente(d, { ...pedido, canal }, true)).ok);
  }
  assert.deepEqual(enviados.map((s) => s.texto.cuerpo), [visto!.cuerpo, visto!.cuerpo]);
});

test('D126: un texto de IA guardado sigue exigiendo aprobación aunque ya no haya clave', async () => {
  const { d, enviados } = deps();
  await d.textos.guardar(claveDeMensaje({ clienteId: 'c-salon', fecha: informe.alCorte, canal: 'email', partes: ['informe_mensual'], mes: '2026-11' }), { asunto: 'a', cuerpo: 'de IA', conIA: true });
  assert.deepEqual(await enviarInformeAlCliente(d, pedido, false), { ok: true, pendiente: true });
  assert.equal(enviados.length, 0);
});
