// Almacén clave-valor para lo que no se puede volver a generar igual (D121): los análisis de Claude y los textos aprobados.
// En memoria para la demostración; en archivos con PROVIDERS=claude, para que sobreviva a un reinicio. En un hosting sin disco
// persistente (Vercel: carpeta temporal, ver directorioDatos.ts) lo guardado se puede perder; para conservarlo hay que cambiarlo por una base que cumpla `AlmacenTextos`.

import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { AlmacenTextos } from './interfaces.ts';

export function almacenEnMemoria(): AlmacenTextos {
  const datos = new Map<string, string>();
  return {
    leer: async (clave) => {
      const texto = datos.get(clave);
      return texto === undefined ? null : JSON.parse(texto);
    },
    guardar: async (clave, valor) => void datos.set(clave, JSON.stringify(valor)),
    borrar: async (clave) => void datos.delete(clave),
  };
}

/** Un archivo por clave. Si el disco falla, el valor queda en memoria: guardar nunca rompe lo que se estaba haciendo. */
export function almacenEnArchivos(directorio: string): AlmacenTextos {
  const memoria = almacenEnMemoria();
  const ruta = (clave: string) => join(directorio, `${createHash('sha256').update(clave).digest('hex')}.json`);
  return {
    leer: async (clave) => {
      const enMemoria = await memoria.leer(clave);
      if (enMemoria !== null) return enMemoria;
      try {
        return JSON.parse(await readFile(ruta(clave), 'utf8'));
      } catch {
        return null;
      }
    },
    guardar: async (clave, valor) => {
      await memoria.guardar(clave, valor);
      try {
        await mkdir(directorio, { recursive: true });
        // Se escribe aparte y se renombra: nadie lee un archivo a medias.
        const temporal = `${ruta(clave)}.${process.pid}.tmp`;
        await writeFile(temporal, JSON.stringify(valor), 'utf8');
        await rename(temporal, ruta(clave));
      } catch (error) {
        console.warn(`[almacen] no se pudo escribir en disco: ${error instanceof Error ? error.message : 'error'}`);
      }
    },
    borrar: async (clave) => {
      await memoria.borrar(clave);
      try {
        await rm(ruta(clave), { force: true });
      } catch {
        // Sin disco no hay nada que borrar.
      }
    },
  };
}
