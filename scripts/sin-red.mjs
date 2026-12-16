// Se carga antes de cada test (ver "test" en package.json): ningún test puede salir a la red ni usar una clave real,
// aunque quien los corra tenga ANTHROPIC_API_KEY o PROVIDERS=claude en su entorno.
delete process.env.ANTHROPIC_API_KEY;
delete process.env.PROVIDERS;
globalThis.fetch = async () => {
  throw new Error('Los tests no pueden usar la red: inyecta un fetch simulado.');
};
