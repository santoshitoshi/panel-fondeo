import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { InformeParaCliente } from '../../core/informeParaCliente.ts';
import { CLIENTES } from './datos.ts';
import { enviosSimulados } from './envios.ts';

test('cada comercio tiene un destinatario ficticio y distinto', async () => {
  const vistos = new Set<string>();
  for (const c of CLIENTES) {
    const d = await enviosSimulados.destinatario(c.id);
    assert.ok(d, c.id);
    assert.match(d.email, /^[a-z0-9.-]+@[a-z0-9-]+\.example$/, 'dominio reservado .example: nunca llega a una persona real');
    assert.match(d.whatsapp, /^\+1 787-555-01\d\d$/, '555-01xx está reservado para ficción');
    assert.ok(d.contacto.length > 0);
    vistos.add(d.email).add(d.whatsapp);
  }
  assert.equal(vistos.size, CLIENTES.length * 2);
  assert.equal(await enviosSimulados.destinatario('no-existe'), undefined);
});

test('enviar solo simula: devuelve "enviado_simulado" con la fecha del informe y no toca la red', async () => {
  const informe = { alCorte: '2026-12-13' } as InformeParaCliente;
  const globales = globalThis as { fetch?: unknown };
  const fetchOriginal = globales.fetch;
  globales.fetch = () => { throw new Error('el envío simulado no debe usar la red'); };
  try {
    const r = await enviosSimulados.enviar({ clienteId: 'c-salon', canal: 'email', destinatario: 'x@y.example', informe });
    assert.deepEqual(r, { estado: 'enviado_simulado', fecha: '2026-12-13' });
  } finally {
    globales.fetch = fetchOriginal;
  }
});
