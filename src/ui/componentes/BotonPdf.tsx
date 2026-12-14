'use client';

// Guardar como PDF = el diálogo de impresión del navegador (D24): el CSS de impresión arma la página.
export function BotonPdf() {
  return <button type="button" className="boton boton-primario" onClick={() => window.print()}>Descargar PDF</button>;
}
