// D107: la bandeja se lee por secciones, lo más urgente primero.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cuentaDeInformes, seccionesDeBandeja, textoBotonInformes, tipoDeMensaje } from './seccionesBandeja.ts';
import type { ParteMensaje } from './bandeja.ts';
import { leerTareaAnalista } from './cobranzaPreventiva.ts';

const fila = (clave: string, ...partes: ParteMensaje[]) => ({ clave, partes });
const claves = (filas: readonly { clave: string }[]) => filas.map((f) => f.clave);

test('cobranza (con o sin informe) primero y por urgencia; informes solos y prestamista aparte', () => {
  const s = seccionesDeBandeja([
    fila('solo1', 'informe_mensual'), fila('rec', 'informe_mensual', 'recordatorio'), fila('amable', 'amable'),
    fila('firmeA', 'informe_mensual', 'firme'), fila('pres', 'informe_prestamista'), fila('firmeB', 'firme'),
  ]);
  assert.deepEqual(s.map((x) => [x.id, x.titulo]), [['cobranza', 'Cobranza'], ['informes', 'Informes mensuales'], ['prestamista', 'Prestamista']]);
  assert.deepEqual(claves(s[0]!.filas), ['firmeA', 'firmeB', 'amable', 'rec']);
  assert.deepEqual(claves(s[1]!.filas), ['solo1']);
});

test('las secciones vacías no aparecen', () => {
  assert.deepEqual(seccionesDeBandeja([]), []);
  assert.deepEqual(seccionesDeBandeja([fila('a', 'informe_mensual')]).map((s) => s.id), ['informes']);
});

test('el tipo de un mensaje es su parte más urgente', () => {
  assert.equal(tipoDeMensaje(['informe_mensual', 'firme']), 'firme');
  assert.equal(tipoDeMensaje(['informe_mensual', 'recordatorio']), 'recordatorio');
  assert.equal(tipoDeMensaje(['informe_mensual']), 'informe_mensual');
  assert.equal(tipoDeMensaje(['informe_prestamista']), 'informe_prestamista');
});

test('el botón de la sección de informes dice cuántos aprueba', () => {
  assert.equal(textoBotonInformes(26), 'Aprobar los 26 informes');
  assert.equal(textoBotonInformes(1), 'Aprobar el informe');
});

test('del aviso al analista guardado salen el monto y los días; un texto distinto no se inventa', () => {
  const t = 'Autos Isla Rent: 2 cuotas atrasadas ($2,000.00), 13 días desde la cuota del 30 nov 2026. Ya recibió el aviso firme: toca contacto directo para acordar un plan de pago.';
  assert.deepEqual(leerTareaAnalista(t), { monto: '$2,000.00', dias: 13 });
  assert.equal(leerTareaAnalista('Otra cosa'), null);
});

test('D111: el filtro "Informe mensual" separa los solos (los de su sección) de los que van con cobranza', () => {
  const solos = [fila('a', 'informe_mensual'), fila('b', 'informe_mensual')];
  const combinado = fila('c', 'informe_mensual', 'firme');
  assert.equal(cuentaDeInformes([...solos, combinado, fila('d', 'amable')]), '2 + 1 con cobranza');
  assert.equal(cuentaDeInformes(solos), '2');
  assert.equal(cuentaDeInformes([combinado]), '0 + 1 con cobranza');
});
