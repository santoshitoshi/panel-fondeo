// pdfkit queda fuera del empaquetado (D41). El rastreo de archivos ya lo incluye, con sus fuentes, en las funciones de PDF (D129).
// D98: Comercio minorista y Servicios pasaron a un solo sector. La consulta (?subrubro, ?fecha, ?q) pasa sola al destino.
const SECTORES_UNIFICADOS = ['servicios', 'minorista', 'comercio-minorista'];

export default {
  serverExternalPackages: ['pdfkit'],
  redirects: async () => SECTORES_UNIFICADOS.map((viejo) => ({ source: `/sector/${viejo}`, destination: '/sector/comercio-y-servicios', permanent: false })),
};
