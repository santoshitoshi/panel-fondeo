import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAMPOS_DE_MENSAJE, leerHuecos, motivoDeRechazo } from './redaccion.ts';

const motivo = (texto: string) => motivoDeRechazo({ saludo: texto });

test('acepta cortesía, tono y transiciones', () => {
  for (const texto of [
    '¡Esperamos que estés muy bien!',
    'Es un gusto saludarte.',
    'A continuación te compartimos los detalles.',
    'Cuenta con nuestro equipo para cualquier pregunta.',
    'No dudes en escribirnos si quieres conversar.',
    '¡Que tengas un buen día!',
    'Gracias por tu confianza. Estamos para apoyarte.',
    'Quedamos a la orden.',
    'Estamos a tu disposición.',
  ]) assert.equal(motivo(texto), null, texto);
});

test('rechaza cifras: con dígitos, con símbolos o escritas en palabras', () => {
  for (const texto of ['Son 2 detalles.', 'Un saludo ½.', 'Te compartimos $ de más.', 'Van tres detalles para ti.', 'Un saludo a la mitad.', 'Te mandamos quinientos saludos.', 'Un saludo ２.']) {
    assert.equal(motivo(texto), 'escribe_cifras', texto);
  }
});

test('rechaza fechas y plazos', () => {
  for (const texto of ['Escríbenos antes del viernes.', 'Te esperamos el quince de enero.', 'Hablemos mañana.', 'Nos vemos en diciembre.', 'Gracias por una semana más.', 'Saludos de fin de año.']) {
    assert.notEqual(motivo(texto), null, texto);
  }
});

test('rechaza hechos, también con el sentido invertido', () => {
  for (const texto of [
    'Tus ventas subieron.', 'Las ventas bajaron.', 'Ya estás al día.', 'Tu cuota está pagada.', 'No tienes nada pendiente.', 'Todo en orden.',
    'Puedes ignorar lo que sigue.', 'Lo siguiente no aplica.', 'Vas muy bien.', 'Recibimos tu pago.', 'Puedes estar tranquilo.',
    '¡Felicidades por el logro!', 'Tu préstamo quedó saldado.', 'Hubo una mejora.', 'ESTÁS AL DÍA.',
  ]) assert.equal(motivo(texto), 'afirma_hechos', texto);
});

test('rechaza presión, datos internos, nombres propios, saltos de línea, otros alfabetos y textos largos', () => {
  for (const texto of [
    'Evita consecuencias legales.', 'Tu cuenta de riesgo.', 'Un saludo para Marta.', 'Un saludo.\nOtro saludo.', 'Un sаludo cordial.', `Saludos ${'cordiales '.repeat(30)}`,
  ]) assert.equal(motivo(texto), 'texto_no_permitido', texto);
});

test('leerHuecos pide cada campo como texto no vacío y descarta lo que sobre', () => {
  const bien = { saludo: 'a', transicion: 'b', despedida: 'c' };
  assert.deepEqual(leerHuecos({ ...bien, extra: 'x' }, CAMPOS_DE_MENSAJE), bien);
  for (const crudo of [null, 'x', {}, { ...bien, saludo: '' }, { ...bien, despedida: 3 }, { saludo: 'a', transicion: 'b' }]) assert.equal(leerHuecos(crudo, CAMPOS_DE_MENSAJE), null);
});
