// Fondo general (D112): foto, grilla tenue, burbujas quietas y marca de agua. Solo decoración, sin movimiento.

/** Burbujas fijas (no al azar: servidor y navegador pintan lo mismo): [izquierda %, arriba %, diámetro px]. */
const BURBUJAS = [
  [8, 18, 6], [27, 7, 14], [44, 31, 5], [63, 12, 8], [86, 9, 22], [94, 44, 7], [17, 63, 18], [52, 71, 6], [73, 86, 34], [36, 92, 10],
] as const;

export function FondoGeneral() {
  return (
    <div className="fg-fondo" aria-hidden="true">
      <div className="fg-grilla" />
      {BURBUJAS.map(([izquierda, arriba, diametro]) => (
        <span key={`${izquierda}-${arriba}`} className="fg-burbuja" style={{ left: `${izquierda}%`, top: `${arriba}%`, width: diametro, height: diametro }} />
      ))}
      <div className="fg-marca" />
    </div>
  );
}
