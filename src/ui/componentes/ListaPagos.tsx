'use client';

// Los 5 pagos más recientes y un botón que despliega el resto. Recibe datos planos del servidor.

import { useState } from 'react';
import type { Pago } from '../../domain/types.ts';
import { abreviarHash, formatearCentavos, formatearFechaLarga } from '../../core/formato.ts';

const VISIBLES = 5;

export function ListaPagos({ pagos }: { pagos: Pago[] }) {
  const [todos, setTodos] = useState(false);
  const recientes = [...pagos].reverse();
  const filas = todos ? recientes : recientes.slice(0, VISIBLES);
  const ocultos = recientes.length - VISIBLES;
  return (
    <>
      <table className="tabla">
        <thead><tr><th>Fecha</th><th className="num">Monto</th></tr></thead>
        <tbody>
          {filas.map((p) => (
            <tr key={p.id}><td>{formatearFechaLarga(p.fecha)}{p.cripto && <><span className="cripto-chip">{p.cripto.activo}</span><span className="cripto-hash" title={p.cripto.hash}>{abreviarHash(p.cripto.hash)}</span></>}</td><td className="num">{formatearCentavos(p.monto)}</td></tr>
          ))}
        </tbody>
      </table>
      {ocultos > 0 && (
        <button type="button" className="boton" aria-expanded={todos} onClick={() => setTodos(!todos)}>
          {todos ? 'Ver menos' : `Ver todos (${ocultos} más)`}
        </button>
      )}
    </>
  );
}
