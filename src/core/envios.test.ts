import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG_PREDETERMINADA, agregarPendiente, aprobar, descartarPendiente, leerGuardado, puedeSimular, serializarGuardado, type Guardado } from './envios.ts';

const vacio: Guardado = { config: CONFIG_PREDETERMINADA, historial: [] };

test('por defecto: desactivado, día 1, email y con aprobación previa', () => {
  assert.deepEqual(CONFIG_PREDETERMINADA, { activo: false, dia: 1, canal: 'email', requiereAprobacion: true });
});

test('leerGuardado: texto vacío, roto o de otra versión cae en el predeterminado', () => {
  for (const malo of [null, '', 'no es json', '[]', '{"version":1}', '{"version":9,"config":{}}', '{"version":1,"config":null,"historial":[]}']) {
    assert.deepEqual(leerGuardado(malo), vacio, String(malo));
  }
});

test('leerGuardado: acepta lo válido y corrige lo inválido campo por campo', () => {
  const texto = JSON.stringify({
    version: 1,
    config: { activo: true, dia: 40, canal: 'sms', requiereAprobacion: 'si' },
    historial: [
      { id: 'a', mes: '2026-11', canal: 'whatsapp', destinatario: '+1 787-555-0101', estado: 'enviado_simulado', fecha: '2026-12-01' },
      { id: 'b', mes: 'x', canal: 'email', destinatario: 'a@b', estado: 'pendiente_aprobacion', fecha: '2026-12-01' },
      { id: 'c', estado: 'enviado_real' },
      'basura',
    ],
  });
  const g = leerGuardado(texto);
  assert.deepEqual(g.config, { activo: true, dia: 1, canal: 'email', requiereAprobacion: true });
  assert.equal(g.historial.length, 1);
  assert.equal(g.historial[0]!.id, 'a');
});

test('leerGuardado: el día se acepta de 1 a 28 y solo si es entero', () => {
  const con = (dia: unknown) => leerGuardado(JSON.stringify({ version: 1, config: { activo: false, dia, canal: 'email', requiereAprobacion: false }, historial: [] })).config;
  assert.equal(con(28).dia, 28);
  assert.equal(con(1).dia, 1);
  for (const dia of [0, 29, 12.5, '5', null]) assert.equal(con(dia).dia, 1, String(dia));
  assert.equal(con(5).requiereAprobacion, false);
});

test('agregarPendiente deja una entrada pendiente, la más nueva primero', () => {
  const g = agregarPendiente(vacio, { mes: '2026-11', canal: 'email', destinatario: 'a@b.example', fecha: '2026-12-13' }, 'id-1');
  assert.deepEqual(g.historial, [{ id: 'id-1', mes: '2026-11', canal: 'email', destinatario: 'a@b.example', estado: 'pendiente_aprobacion', fecha: '2026-12-13' }]);
  assert.equal(vacio.historial.length, 0, 'no muta');
});

test('aprobar cambia la entrada a "Enviado (simulado)" con la fecha de envío', () => {
  const g = agregarPendiente(vacio, { mes: '2026-11', canal: 'email', destinatario: 'a@b.example', fecha: '2026-12-13' }, 'id-1');
  const h = aprobar(g, 'id-1', '2026-12-14');
  assert.equal(h.historial.length, 1);
  assert.deepEqual(h.historial[0], { id: 'id-1', mes: '2026-11', canal: 'email', destinatario: 'a@b.example', estado: 'enviado_simulado', fecha: '2026-12-14' });
  assert.deepEqual(aprobar(h, 'id-1', '2026-12-15'), h, 'una entrada ya enviada no se vuelve a enviar');
  assert.deepEqual(aprobar(g, 'no-existe', '2026-12-14'), g);
});

test('puedeSimular: una sola entrada por mes y canal', () => {
  assert.equal(puedeSimular(vacio, '2026-11', 'email'), true);
  const g = agregarPendiente(vacio, { mes: '2026-11', canal: 'email', destinatario: 'x', fecha: '2026-12-13' }, 'id-1');
  assert.equal(puedeSimular(g, '2026-11', 'email'), false);
  assert.equal(puedeSimular(g, '2026-11', 'whatsapp'), true);
  assert.equal(puedeSimular(g, '2026-10', 'email'), true);
});

test('descartarPendiente: quita solo una entrada pendiente (rechazar en la bandeja); lo enviado no se toca', () => {
  const p = agregarPendiente(vacio, { mes: '2026-11', canal: 'email', destinatario: 'a@b.example', fecha: '2026-12-13' }, '2026-11-email');
  assert.equal(descartarPendiente(p, '2026-11-email').historial.length, 0);
  assert.equal(descartarPendiente(p, 'otro'), p);
  const enviado = aprobar(p, '2026-11-email', '2026-12-14');
  assert.equal(descartarPendiente(enviado, '2026-11-email'), enviado);
});

test('quién preparó el envío se guarda en la entrada, sobrevive a aprobar y a recargar; sin dato no se inventa', () => {
  const ana = { usuario: 'analista', rol: 'analista' } as const;
  const con = agregarPendiente(vacio, { mes: '2026-11', canal: 'email', destinatario: 'a@b.example', fecha: '2026-12-13', preparadoPor: ana }, '2026-11-email');
  assert.deepEqual(con.historial[0]!.preparadoPor, ana);
  assert.deepEqual(aprobar(con, '2026-11-email', '2026-12-14').historial[0]!.preparadoPor, ana);
  assert.deepEqual(leerGuardado(serializarGuardado(con)).historial[0]!.preparadoPor, ana);
  const sin = agregarPendiente(vacio, { mes: '2026-11', canal: 'email', destinatario: 'a@b.example', fecha: '2026-12-13' }, '2026-11-email');
  assert.ok(!('preparadoPor' in sin.historial[0]!));
  const roto = JSON.parse(serializarGuardado(con));
  roto.historial[0].preparadoPor = { usuario: 5, rol: 'jefe' };
  const leido = leerGuardado(JSON.stringify(roto));
  assert.equal(leido.historial.length, 1);
  assert.ok(!('preparadoPor' in leido.historial[0]!));
});
