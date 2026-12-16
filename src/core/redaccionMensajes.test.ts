import { test } from 'node:test';
import assert from 'node:assert/strict';
import { armarAvisoParaCliente, CONTACTO_COBRANZA_DEMO, textoMensajeDelDia } from './avisoParaCliente.ts';
import { CIERRE_CLIENTE } from './informeParaCliente.ts';
import { borradorDe, redaccionDePlantilla } from './redaccionMensajes.ts';
import { motivoDeRechazoDeMensaje, type Redaccion } from './redaccion.ts';

const aviso = armarAvisoParaCliente(
  { nombre: 'Lavadero Sol', paso: 'firme', alCorte: '2026-12-13', diasAtraso: 9, cuotasAtrasadas: 2, montoAtrasado: 40_000, cuota: { fecha: '2026-12-04', monto: 20_000 }, diasParaVencer: null, saldo: 500_000 },
  CONTACTO_COBRANZA_DEMO,
);
const pedido = { para: 'cliente', destinatarioId: 'c-x', periodo: '2026-12-13', contenido: { aviso } } as const;

test('la plantilla es la de hoy y la redacción deja fijos el contacto y el cierre', async () => {
  const b = borradorDe(pedido);
  assert.deepEqual(b.plantilla, textoMensajeDelDia(null, aviso));
  assert.deepEqual(await redaccionDePlantilla.redactar(pedido), b.plantilla);
  assert.equal(redaccionDePlantilla.activa(), false);
  const enviado = [b.redaccion.titular, ...b.redaccion.puntos].join('\n');
  assert.ok(!enviado.includes(CONTACTO_COBRANZA_DEMO.telefono) && !enviado.includes(CONTACTO_COBRANZA_DEMO.correo) && !enviado.includes(CIERRE_CLIENTE));
  assert.deepEqual(b.armar(b.redaccion), { ...b.plantilla, conIA: true });
});

const rechazo = (cambiar: (s: string) => string): string | null => {
  const b = borradorDe(pedido);
  const r: Redaccion = { titular: cambiar(b.redaccion.titular), puntos: b.redaccion.puntos.map(cambiar), recomendacion: null };
  return motivoDeRechazoDeMensaje(b.redaccion, r, b.literales);
};

test('un mensaje con otras palabras y las mismas cifras pasa', () => {
  assert.equal(rechazo((s) => `${s} Aquí estamos.`), null);
});

test('una cifra cambiada, quitada o agregada, o un mes distinto, se rechaza', () => {
  assert.equal(rechazo((s) => s.replace('$200.00', '$250.00')), 'cifras_distintas');
  assert.equal(rechazo((s) => s.replace('$200.00', 'tu cuota')), 'cifras_distintas');
  assert.equal(rechazo((s) => s.replace('.', ', antes del 20.')), 'cifras_distintas');
  assert.equal(rechazo((s) => s.replace('dic', 'ene')), 'cifras_distintas');
});

test('amenazas, datos internos y perder el nombre del comercio se rechazan', () => {
  assert.equal(rechazo((s) => `${s} O habrá consecuencias legales.`), 'texto_no_permitido');
  assert.equal(rechazo((s) => `${s} Tu cuenta está en riesgo.`), 'texto_no_permitido');
  assert.equal(rechazo((s) => s.replaceAll('Lavadero Sol', 'tu negocio')), 'texto_no_permitido');
  assert.equal(rechazo((s) => `${s}\nOtra línea`), 'texto_no_permitido');
});
