import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearProviders } from '../providers/index.ts';
import { factorEstacional, sumaDeFactores, temporadaDeSector } from './estacionalidad.ts';
import { SECTORES, sectorDeRubro } from './sectores.ts';

const turismo = temporadaDeSector('turismo');

test('D134: solo Turismo tiene temporada; los demás sectores venden parejo todo el año', () => {
  assert.equal(turismo?.nota, 'Incluye temporada alta dic–abr');
  assert.deepEqual(SECTORES.filter((s) => temporadaDeSector(s) !== null), ['turismo']);
});

test('D134: alta de diciembre a abril (100), transición en mayo y noviembre (55), baja el resto (40)', () => {
  const por = (mes: string) => factorEstacional(turismo, `2026-${mes}-15`);
  assert.deepEqual(['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map(por), [100, 100, 100, 100, 55, 40, 40, 40, 40, 40, 55, 100]);
  assert.equal(factorEstacional(null, '2026-08-15'), 100);
});

test('D134: la suma de factores cuenta los días posteriores a la fecha, sin incluirla', () => {
  assert.equal(sumaDeFactores(turismo, '2026-11-29', 2), 55 + 100); // 30 nov y 1 dic
  assert.equal(sumaDeFactores(null, '2026-11-29', 30), 3_000);
});

test('D134: los factores coinciden con lo que muestran los datos simulados de cada sector', async () => {
  const p = crearProviders('mock');
  const rango = { desde: await p.primerDia(), hasta: p.fechaCorte() };
  const porSector = new Map<string, Map<string, { total: number; factor: number }>>();
  for (const c of await p.clientes.listar()) {
    const temporada = temporadaDeSector(sectorDeRubro(c.rubro));
    const meses = porSector.get(sectorDeRubro(c.rubro)) ?? new Map();
    porSector.set(sectorDeRubro(c.rubro), meses);
    for (const v of await p.ventas.ventas(c.id, rango)) {
      const mes = v.fecha.slice(5, 7);
      const acumulado = meses.get(mes) ?? { total: 0, factor: factorEstacional(temporada, v.fecha) };
      acumulado.total += v.monto;
      meses.set(mes, acumulado);
    }
  }
  const dias = { '09': 30, '10': 31, '11': 30 } as const;
  for (const [sector, meses] of porSector) {
    const nivel = (mes: keyof typeof dias) => (meses.get(mes)!.total / dias[mes]) * (100 / meses.get(mes)!.factor);
    // Quitada la temporada, octubre y noviembre venden parecido a septiembre (los escenarios de caída mueven poco un sector).
    for (const mes of ['10', '11'] as const) assert.ok(Math.abs(nivel(mes) / nivel('09') - 1) < 0.1, `${sector} ${mes}: ${nivel(mes) / nivel('09')}`);
  }
});
