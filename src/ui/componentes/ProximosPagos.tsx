'use client';

// Lista de próximos pagos de Inicio: los primeros 6 y "Ver todos (N más)". Recibe datos planos.
import { Enlace } from './Enlace.tsx';
import { useId, useState } from 'react';
import { estadoCuotas, formatearCentavos, formatearFechaLarga } from '../../core/formato.ts';
import { dividirLista, type PagoProximo } from '../../core/inicio.ts';
import { Trazos } from './Casilla.tsx';
import { Lista } from './ListasInicio.tsx';

const VISIBLES = 6;

function Fila({ p }: { p: PagoProximo }) {
  const cuotas = p.cuotasAtrasadas > 0 ? estadoCuotas(p.cuotasAtrasadas) : null;
  return (
    <li className="fila-lista">
      <span className="fila-principal">
        <Enlace href={`/comercio/${p.clienteId}`} className="fila-nombre fila-nombre-enlace" data-tic="fila-comercio">{p.nombre}</Enlace>
        <span className="fila-dato">{formatearFechaLarga(p.fecha)}</span>
        {cuotas && <span className={`chip-severidad severidad-${cuotas.estado}`}>{cuotas.texto}</span>}
      </span>
      <span className="fila-monto">{formatearCentavos(p.monto)}</span>
    </li>
  );
}

export function ProximosPagos({ pagos }: { pagos: readonly PagoProximo[] }) {
  const [todos, setTodos] = useState(false);
  const idResto = useId();
  const { visibles, resto } = dividirLista(pagos, VISIBLES);
  return (
    <Lista id="lista-pagos" titulo="Próximos pagos (7 días)" tono="azul" cantidad={pagos.length}
      icono={<Trazos><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M8 3v4M16 3v4" /></Trazos>}
      pie={resto.length > 0 && (
        <button type="button" className="ver-todos" aria-expanded={todos} aria-controls={idResto} onClick={() => setTodos((t) => !t)}>
          {todos ? 'Ver menos' : `Ver todos (${resto.length} más)`}
        </button>
      )}>
      {visibles.map((p) => <Fila key={p.clienteId} p={p} />)}
      {todos && resto.map((p) => <Fila key={p.clienteId} p={p} />)}
    </Lista>
  );
}
