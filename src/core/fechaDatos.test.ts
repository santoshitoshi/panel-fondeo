import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DIAS_MINIMOS_DE_HISTORIA, celdasDelMes, conFechaEnHref, fechaDesdeConsulta, fechaHabilitada, fechasHabilitadas,
  mesAnteriorHabilitado, mesSiguienteHabilitado, moverFoco,
} from './fechaDatos.ts';

// Datos del mock: 120 días terminando el 13 dic 2026 → el primero es el 16 ago.
const RANGO = fechasHabilitadas('2026-08-16', '2026-12-13');

test('fechasHabilitadas: desde el primer día con 28 días de historia hasta el último cargado', () => {
  assert.equal(DIAS_MINIMOS_DE_HISTORIA, 28);
  assert.deepEqual(RANGO, { desde: '2026-09-12', hasta: '2026-12-13' });
});

test('fechasHabilitadas: con menos historia que el mínimo queda solo el último día', () => {
  assert.deepEqual(fechasHabilitadas('2026-12-01', '2026-12-13'), { desde: '2026-12-13', hasta: '2026-12-13' });
});

test('fechaHabilitada: los bordes valen; antes, después y lo que no es fecha, no', () => {
  assert.equal(fechaHabilitada('2026-09-12', RANGO), true);
  assert.equal(fechaHabilitada('2026-12-13', RANGO), true);
  assert.equal(fechaHabilitada('2026-09-11', RANGO), false);
  assert.equal(fechaHabilitada('2026-12-14', RANGO), false);
  assert.equal(fechaHabilitada('2026-02-30', RANGO), false);
});

test('fechaDesdeConsulta: una fecha válida se respeta; lo demás cae en el último día', () => {
  assert.equal(fechaDesdeConsulta('2026-11-30', RANGO), '2026-11-30');
  for (const raro of [undefined, '', 'hoy', '2026-11-3', '2026-13-01', '2026-02-30', '30/11/2026', ' 2026-11-30', ['2026-11-30', '2026-10-01']]) {
    assert.equal(fechaDesdeConsulta(raro, RANGO), '2026-12-13', String(raro));
  }
});

test('fechaDesdeConsulta: fuera del rango se acerca al borde (futuro → último día, antes de la historia → primer día)', () => {
  assert.equal(fechaDesdeConsulta('2027-01-01', RANGO), '2026-12-13');
  assert.equal(fechaDesdeConsulta('2026-01-01', RANGO), '2026-09-12');
});

test('celdasDelMes: semanas de domingo a sábado, con huecos y días habilitados según el rango', () => {
  const semanas = celdasDelMes('2026-12', RANGO);
  assert.ok(semanas.every((s) => s.length === 7));
  // 1 dic 2026 es martes: domingo y lunes vacíos.
  assert.deepEqual(semanas[0]!.map((c) => c?.fecha ?? null), [null, null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
  const todos = semanas.flat().filter((c) => c !== null);
  assert.equal(todos.length, 31);
  assert.equal(todos.find((c) => c.fecha === '2026-12-13')!.habilitada, true);
  assert.equal(todos.find((c) => c.fecha === '2026-12-14')!.habilitada, false);
  const sept = celdasDelMes('2026-09', RANGO).flat().filter((c) => c !== null);
  assert.equal(sept.find((c) => c.fecha === '2026-09-11')!.habilitada, false);
  assert.equal(sept.find((c) => c.fecha === '2026-09-12')!.habilitada, true);
});

test('mes anterior y siguiente: solo si el mes vecino tiene algún día habilitado', () => {
  assert.equal(mesAnteriorHabilitado('2026-09', RANGO), false);
  assert.equal(mesAnteriorHabilitado('2026-10', RANGO), true);
  assert.equal(mesSiguienteHabilitado('2026-11', RANGO), true);
  assert.equal(mesSiguienteHabilitado('2026-12', RANGO), false);
});

test('moverFoco: flechas de a un día y de a una semana, Inicio/Fin de la semana, RePág/AvPág de a un mes; nunca sale del rango', () => {
  assert.equal(moverFoco('2026-11-30', 'ArrowLeft', RANGO), '2026-11-29');
  assert.equal(moverFoco('2026-11-30', 'ArrowRight', RANGO), '2026-12-01');
  assert.equal(moverFoco('2026-11-30', 'ArrowUp', RANGO), '2026-11-23');
  assert.equal(moverFoco('2026-11-30', 'ArrowDown', RANGO), '2026-12-07');
  assert.equal(moverFoco('2026-11-30', 'Home', RANGO), '2026-11-29'); // domingo
  assert.equal(moverFoco('2026-11-30', 'End', RANGO), '2026-12-05'); // sábado
  assert.equal(moverFoco('2026-11-30', 'PageUp', RANGO), '2026-10-30');
  assert.equal(moverFoco('2026-10-31', 'PageDown', RANGO), '2026-11-30'); // 31 nov no existe: último día del mes
  assert.equal(moverFoco('2026-12-13', 'ArrowRight', RANGO), '2026-12-13');
  assert.equal(moverFoco('2026-12-10', 'ArrowDown', RANGO), '2026-12-13');
  assert.equal(moverFoco('2026-09-12', 'ArrowLeft', RANGO), '2026-09-12');
  assert.equal(moverFoco('2026-12-13', 'End', RANGO), '2026-12-13');
  assert.equal(moverFoco('2026-11-30', 'a', RANGO), null);
});

test('conFechaEnHref: agrega ?fecha, la respeta junto a otros parámetros y la quita si es el último día', () => {
  assert.equal(conFechaEnHref('/sector/lavadero', '2026-11-30', RANGO.hasta), '/sector/lavadero?fecha=2026-11-30');
  assert.equal(conFechaEnHref('/?semanas=4', '2026-11-30', RANGO.hasta), '/?semanas=4&fecha=2026-11-30');
  assert.equal(conFechaEnHref('/comercio/c-salon?periodo=30#x', '2026-11-30', RANGO.hasta), '/comercio/c-salon?periodo=30&fecha=2026-11-30#x');
  assert.equal(conFechaEnHref('/comercio/c-salon?fecha=2026-10-01', '2026-11-30', RANGO.hasta), '/comercio/c-salon?fecha=2026-11-30');
  assert.equal(conFechaEnHref('/comercio/c-salon?fecha=2026-10-01&periodo=30', RANGO.hasta, RANGO.hasta), '/comercio/c-salon?periodo=30');
  assert.equal(conFechaEnHref('/?fecha=2026-10-01', RANGO.hasta, RANGO.hasta), '/');
  assert.equal(conFechaEnHref('/', null, RANGO.hasta), '/');
});
