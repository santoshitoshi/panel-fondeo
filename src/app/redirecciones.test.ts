// D98: las direcciones de los sectores que se unificaron siguen llevando a algún lado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esSector } from '../core/sectores.ts';

type Redireccion = { source: string; destination: string; permanent: boolean };

test('D98: las rutas viejas redirigen al sector nuevo (Next conserva ?subrubro y el resto de la consulta)', async () => {
  const config = (await import(new URL('../../next.config.mjs', import.meta.url).href)) as { default: { redirects: () => Promise<Redireccion[]> } };
  const redirecciones = await config.default.redirects();
  assert.deepEqual(redirecciones.map((r) => r.source).sort(), ['/sector/comercio-minorista', '/sector/minorista', '/sector/servicios']);
  for (const r of redirecciones) {
    assert.equal(r.destination, '/sector/comercio-y-servicios');
    assert.ok(esSector(r.destination.split('/').pop()));
    assert.equal(r.permanent, false);
  }
});
