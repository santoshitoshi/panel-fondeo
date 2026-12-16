import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ELEMENTOS_CON_TIC, ELEMENTO_DE_SALIDA, FACTOR_VOLUMEN, eventoDeToque, MIN_ENTRE_POPS_MS, PARAMETROS_POP, SONIDOS, puedeSonar, sonidoDeEvento, tonosDeSonido } from './sonido.ts';

test('los tres pops duran entre 120 y 180 ms, con volumen bajo y ataque sin clic', () => {
  for (const p of Object.values(PARAMETROS_POP)) {
    assert.ok(p.duracion >= 0.12 && p.duracion <= 0.18);
    assert.ok(p.volumen > 0 && p.volumen <= 0.1);
    assert.ok(p.ataque >= 0.005 && p.ataque < p.duracion / 2);
  }
});

test('el pop de entrada sube de tono, el de "Listo" baja y el corto sube poco', () => {
  const { subida, bajada, corto } = PARAMETROS_POP;
  assert.ok(subida.hastaHz > subida.desdeHz);
  assert.ok(bajada.hastaHz < bajada.desdeHz);
  assert.ok(corto.hastaHz > corto.desdeHz && corto.hastaHz - corto.desdeHz < subida.hastaHz - subida.desdeHz);
});

test('puedeSonar: el primero suena y no se repite antes de 150 ms', () => {
  assert.equal(puedeSonar(null, 0), true);
  assert.equal(puedeSonar(1_000, 1_000 + MIN_ENTRE_POPS_MS - 1), false);
  assert.equal(puedeSonar(1_000, 1_000 + MIN_ENTRE_POPS_MS), true);
});

test('qué evento suena: ingreso, error, éxito, pop, tic y modo edición', () => {
  assert.equal(sonidoDeEvento('ingreso'), 'ingreso');
  assert.equal(sonidoDeEvento('error'), 'error');
  assert.equal(sonidoDeEvento('envio-aprobado'), 'exito');
  assert.equal(sonidoDeEvento('aprobar-todos'), 'exito');
  assert.equal(sonidoDeEvento('pdf-descargado'), 'bajada');
  assert.equal(sonidoDeEvento('informe-listo'), 'bajada');
  assert.equal(sonidoDeEvento('switch'), 'tic');
  assert.equal(sonidoDeEvento('edicion-entrar'), 'subida');
  assert.equal(sonidoDeEvento('edicion-soltar'), 'corto');
  assert.equal(sonidoDeEvento('edicion-salir'), 'bajada');
});

test('no suenan hover, navegación, filtros, orden, período ni abrir/cerrar paneles', () => {
  for (const e of ['hover', 'navegacion', 'filtro', 'orden', 'periodo', 'panel-abrir', 'panel-cerrar', 'cualquier-cosa']) {
    assert.equal(sonidoDeEvento(e), null, e);
  }
});

test('todos los sonidos son cortos y bajitos; el error es grave y el ingreso asciende', () => {
  for (const id of Object.keys(SONIDOS) as (keyof typeof SONIDOS)[]) {
    const tonos = tonosDeSonido(id);
    const fin = Math.max(...tonos.map((t) => t.retraso + t.duracion));
    assert.ok(fin <= 0.3, `${id} dura ${fin}`);
    for (const t of tonos) assert.ok(t.volumen > 0 && t.volumen <= 0.1, id);
  }
  const error = tonosDeSonido('error');
  assert.ok(error.every((t) => t.desdeHz <= 260 && t.hastaHz <= t.desdeHz), 'grave y sin subir');
  const ingreso = tonosDeSonido('ingreso');
  assert.ok(ingreso.at(-1)!.hastaHz > ingreso[0]!.desdeHz);
  assert.ok(tonosDeSonido('tic')[0]!.volumen < tonosDeSonido('corto')[0]!.volumen, 'el tic es más leve');
});

test('el volumen escala los tonos y nunca supera un tope seguro', () => {
  assert.ok(FACTOR_VOLUMEN.bajo < FACTOR_VOLUMEN.medio && FACTOR_VOLUMEN.medio < FACTOR_VOLUMEN.alto);
  assert.equal(FACTOR_VOLUMEN.medio, 1);
  for (const id of Object.keys(SONIDOS) as (keyof typeof SONIDOS)[]) {
    for (const t of tonosDeSonido(id, 'alto')) assert.ok(t.volumen <= 0.15);
    assert.ok(tonosDeSonido(id, 'bajo')[0]!.volumen < tonosDeSonido(id, 'alto')[0]!.volumen);
  }
});

test('D80: qué elementos de navegación hacen tic al tocarlos', () => {
  assert.deepEqual([...ELEMENTOS_CON_TIC], ['tarjeta-sector', 'item-barra', 'tarjeta-comercio', 'fila-comercio', 'perfil-usuario', 'perfil-preferencias', 'tarjeta-agente', 'perfil-mi-perfil']);
  for (const e of ELEMENTOS_CON_TIC) {
    assert.equal(eventoDeToque(e), 'tic-navegacion');
    assert.equal(sonidoDeEvento(eventoDeToque(e)!), 'tic'); // el mismo tic del selector de volumen
  }
});

test('D80: nada más hace tic: ni elementos sin marca, ni botones, ni valores raros', () => {
  for (const v of [null, undefined, '', 'boton', 'hover', 'tarjeta', 'ITEM-BARRA', 'constructor', 'perfil-perfil']) assert.equal(eventoDeToque(v), null, String(v));
});

test('D82: menú de perfil: tic al abrir y en Preferencias; "Cerrar sesión" con el pop descendente; "Mi perfil" con tic (D116)', () => {
  assert.equal(eventoDeToque('perfil-usuario'), 'tic-navegacion');
  assert.equal(eventoDeToque('perfil-preferencias'), 'tic-navegacion');
  assert.equal(eventoDeToque(ELEMENTO_DE_SALIDA), 'cerrar-sesion');
  assert.equal(sonidoDeEvento('cerrar-sesion'), sonidoDeEvento('edicion-salir')); // el mismo pop que "Listo" del modo edición
  assert.equal(sonidoDeEvento('cerrar-sesion'), 'bajada');
  assert.equal(eventoDeToque('perfil-mi-perfil'), 'tic-navegacion');
});

test('elegir una fecha de los datos hace el tic suave (D83), igual que los switches', () => {
  assert.equal(sonidoDeEvento('fecha-elegida'), 'tic');
});
