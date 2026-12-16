// Generador determinístico de datos de prueba (misma semilla = mismos datos).
// Escenarios incluidos a propósito, para que los tests y la demo tengan algo que detectar:
//   - c-salon:       caída de ventas de ~40% en los últimos 14 días  -> debe disparar ALERTA.
//   - c-restaurante: deposita ~25% menos del efectivo vendido en las últimas 3 semanas
//                    -> debe aparecer como DIFERENCIA en la conciliación.
//   - c-lavadero y c-ganaderia: sanos (sin alertas ni diferencias).
//   - Los 12 comercios con sufijo -2, -3, -4 se agregaron después (D28) y van al final de la lista: así los
//     números aleatorios de los 4 originales no cambian (lo fija originales.test.ts). Cada uno trae un caso:
//     préstamo nuevo, cobertura baja (Atención o Riesgo), cuotas atrasadas, saldado o candidato a renovar.
//   - Los 4 comercios con sufijo -5 (D84) cobran una parte en cripto (USDC/USDT, simulado). Es un medio aparte: no se
//     liquida en el banco, llega como transferencia a la billetera del comercio (TRANSFERENCIAS). Van al final, y sus
//     números aleatorios salen de generadores propios, así que nada de lo anterior cambia. c-restaurante-5 deja de
//     recibir ~1 de cada 3 transferencias en las últimas 4 semanas: es el faltante cripto de la conciliación.
//   - Los 12 comercios de los sectores nuevos (D86: Comercio minorista, Salud, Turismo y hospedaje) van al final, con
//     generadores propios por posición, así que nada de lo anterior cambia. Cada sector trae uno Estable, uno en
//     Atención, uno en Riesgo y uno candidato a renovar. Turismo tiene temporada alta de diciembre a abril (ver
//     `temporada`): las ventas de octubre son la mitad de las de diciembre. Ropa y Tours cobran parte en cripto.
// Reglas de depósito simuladas:
//   - tarjeta/online: se liquidan al día siguiente, descontando 3% de comisión.
//   - efectivo: se deposita todo junto cada lunes (lo vendido de lunes a domingo anterior).

import { diaSemana, sumarDias } from '../../domain/fechas.ts';
import type { ActivoCripto, Centavos, Cliente, Deposito, FechaISO, Pago, Rubro, TransferenciaCripto, Venta } from '../../domain/types.ts';

export const FECHA_FIN: FechaISO = '2026-12-13'; // último día con datos
export const DIAS = 120;
export const COMISION_TARJETA = 0.03;

export const CLIENTES: Cliente[] = [
  { id: 'c-lavadero', nombre: 'Lavadero Burbujas', rubro: 'lavadero',
    prestamo: { montoOtorgado: 1_500_000, totalAPagar: 1_725_000, cuotaSemanal: 450_00, fechaInicio: '2026-09-01' } },
  { id: 'c-salon', nombre: 'Salón Bella Vista', rubro: 'salon',
    prestamo: { montoOtorgado: 800_000, totalAPagar: 920_000, cuotaSemanal: 300_00, fechaInicio: '2026-08-15' } },
  { id: 'c-restaurante', nombre: 'Restaurante El Coquí', rubro: 'restaurante',
    prestamo: { montoOtorgado: 2_500_000, totalAPagar: 2_875_000, cuotaSemanal: 900_00, fechaInicio: '2026-07-01' } },
  { id: 'c-ganaderia', nombre: 'Finca Los Robles', rubro: 'ganaderia',
    prestamo: { montoOtorgado: 4_000_000, totalAPagar: 4_600_000, cuotaSemanal: 1_200_00, fechaInicio: '2026-06-01' } },
  // D28: comercios agregados. Cada uno trae un caso a propósito.
  { id: 'c-ganaderia-2', nombre: 'Finca El Yunque', rubro: 'ganaderia',
    prestamo: { montoOtorgado: 3_000_000, totalAPagar: 3_450_000, cuotaSemanal: 1_000_00, fechaInicio: '2026-11-02' } },
  { id: 'c-ganaderia-3', nombre: 'Hato La Esperanza', rubro: 'ganaderia',
    prestamo: { montoOtorgado: 4_200_000, totalAPagar: 4_830_000, cuotaSemanal: 1_400_00, fechaInicio: '2026-09-07' } },
  { id: 'c-ganaderia-4', nombre: 'Vaquería Monte Verde', rubro: 'ganaderia',
    prestamo: { montoOtorgado: 1_000_000, totalAPagar: 1_150_000, cuotaSemanal: 500_00, fechaInicio: '2026-01-05' } },
  { id: 'c-lavadero-2', nombre: 'AutoSpa Isla Verde', rubro: 'lavadero',
    prestamo: { montoOtorgado: 1_000_000, totalAPagar: 1_150_000, cuotaSemanal: 500_00, fechaInicio: '2026-07-06' } },
  { id: 'c-lavadero-3', nombre: 'Lavadero Express Caguas', rubro: 'lavadero',
    prestamo: { montoOtorgado: 1_200_000, totalAPagar: 1_380_000, cuotaSemanal: 400_00, fechaInicio: '2026-09-14' } },
  { id: 'c-lavadero-4', nombre: 'Lavadero El Brillo', rubro: 'lavadero',
    prestamo: { montoOtorgado: 900_000, totalAPagar: 1_035_000, cuotaSemanal: 400_00, fechaInicio: '2026-10-05' } },
  { id: 'c-restaurante-2', nombre: 'Café La Plaza', rubro: 'restaurante',
    prestamo: { montoOtorgado: 1_800_000, totalAPagar: 2_070_000, cuotaSemanal: 700_00, fechaInicio: '2026-11-09' } },
  { id: 'c-restaurante-3', nombre: 'Fonda Doña Carmen', rubro: 'restaurante',
    prestamo: { montoOtorgado: 3_000_000, totalAPagar: 3_450_000, cuotaSemanal: 4_000_00, fechaInicio: '2026-11-02' } },
  { id: 'c-restaurante-4', nombre: 'Pizzería Bahía', rubro: 'restaurante',
    prestamo: { montoOtorgado: 1_500_000, totalAPagar: 1_725_000, cuotaSemanal: 800_00, fechaInicio: '2026-02-02' } },
  { id: 'c-salon-2', nombre: 'Barbería El Jefe', rubro: 'salon',
    prestamo: { montoOtorgado: 600_000, totalAPagar: 690_000, cuotaSemanal: 300_00, fechaInicio: '2026-10-12' } },
  { id: 'c-salon-3', nombre: 'Estética Marisol', rubro: 'salon',
    prestamo: { montoOtorgado: 2_000_000, totalAPagar: 2_300_000, cuotaSemanal: 1_000_00, fechaInicio: '2026-09-21' } },
  { id: 'c-salon-4', nombre: 'Salón Luna', rubro: 'salon',
    prestamo: { montoOtorgado: 700_000, totalAPagar: 805_000, cuotaSemanal: 300_00, fechaInicio: '2026-09-28' } }, // D36: ~37% pagado, aún no puede renovar
  // D84: comercios que también cobran y pagan en cripto (simulado), uno por sector (el salón y el lavadero son de Comercio y servicios, D98).
  { id: 'c-ganaderia-5', nombre: 'Hacienda Río Grande', rubro: 'ganaderia',
    prestamo: { montoOtorgado: 2_000_000, totalAPagar: 2_300_000, cuotaSemanal: 800_00, fechaInicio: '2026-09-21' } },
  { id: 'c-restaurante-5', nombre: 'Marisquería Mar y Sol', rubro: 'restaurante',
    prestamo: { montoOtorgado: 2_000_000, totalAPagar: 2_300_000, cuotaSemanal: 800_00, fechaInicio: '2026-10-05' } },
  { id: 'c-lavadero-5', nombre: 'Lavado Digital Condado', rubro: 'lavadero',
    prestamo: { montoOtorgado: 1_000_000, totalAPagar: 1_150_000, cuotaSemanal: 400_00, fechaInicio: '2026-10-19' } },
  { id: 'c-salon-5', nombre: 'Estudio Capelli', rubro: 'salon',
    prestamo: { montoOtorgado: 900_000, totalAPagar: 1_035_000, cuotaSemanal: 350_00, fechaInicio: '2026-09-14' } },
  // D86: sectores nuevos. Escenario de cada uno entre paréntesis; los números se calibraron con la cobertura de las últimas 4 semanas.
  { id: 'c-colmado', nombre: 'Colmado Los Hermanos', rubro: 'colmado', // Estable
    prestamo: { montoOtorgado: 800_000, totalAPagar: 920_000, cuotaSemanal: 300_00, fechaInicio: '2026-10-19' } },
  { id: 'c-minimercado', nombre: 'Minimercado La Esquina', rubro: 'minimercado', // Atención: cobertura ~2,3x
    prestamo: { montoOtorgado: 2_000_000, totalAPagar: 2_300_000, cuotaSemanal: 1_000_00, fechaInicio: '2026-10-26' } },
  { id: 'c-ferreteria', nombre: 'Ferretería El Tornillo', rubro: 'ferreteria', // Riesgo: 2 cuotas atrasadas
    prestamo: { montoOtorgado: 1_500_000, totalAPagar: 1_725_000, cuotaSemanal: 600_00, fechaInicio: '2026-09-28' } },
  { id: 'c-ropa', nombre: 'Moda Isleña', rubro: 'ropa', // Candidato a renovar (74% pagado); cobra en cripto
    prestamo: { montoOtorgado: 1_000_000, totalAPagar: 1_150_000, cuotaSemanal: 500_00, fechaInicio: '2026-08-10' } },
  { id: 'c-farmacia', nombre: 'Farmacia San Lucas', rubro: 'farmacia', // Estable
    prestamo: { montoOtorgado: 1_500_000, totalAPagar: 1_725_000, cuotaSemanal: 600_00, fechaInicio: '2026-10-12' } },
  { id: 'c-clinica', nombre: 'Clínica Familiar Borinquen', rubro: 'clinica', // Atención: cobertura ~2,4x
    prestamo: { montoOtorgado: 3_500_000, totalAPagar: 4_025_000, cuotaSemanal: 1_300_00, fechaInicio: '2026-10-05' } },
  { id: 'c-consultorio', nombre: 'Consultorio Dra. Rivera', rubro: 'consultorio', // Riesgo: cobertura ~1,3x
    prestamo: { montoOtorgado: 3_000_000, totalAPagar: 3_450_000, cuotaSemanal: 1_400_00, fechaInicio: '2026-10-19' } },
  { id: 'c-optica', nombre: 'Óptica Visión Clara', rubro: 'optica', // Candidato a renovar (78% pagado)
    prestamo: { montoOtorgado: 900_000, totalAPagar: 1_035_000, cuotaSemanal: 450_00, fechaInicio: '2026-08-03' } },
  { id: 'c-hotel', nombre: 'Hotel Casa del Mar', rubro: 'hotel', // Estable (temporada alta)
    prestamo: { montoOtorgado: 5_000_000, totalAPagar: 5_750_000, cuotaSemanal: 1_200_00, fechaInicio: '2026-09-14' } },
  { id: 'c-parador', nombre: 'Parador Los Flamboyanes', rubro: 'parador', // Atención: cobertura ~2,4x
    prestamo: { montoOtorgado: 4_000_000, totalAPagar: 4_600_000, cuotaSemanal: 1_500_00, fechaInicio: '2026-10-12' } },
  { id: 'c-autos', nombre: 'Autos Isla Rent', rubro: 'autos', // Riesgo: 2 cuotas atrasadas
    prestamo: { montoOtorgado: 2_500_000, totalAPagar: 2_875_000, cuotaSemanal: 1_000_00, fechaInicio: '2026-09-21' } },
  { id: 'c-tours', nombre: 'Tours Isla Bonita', rubro: 'tours', // Candidato a renovar (74% pagado); cobra en cripto
    prestamo: { montoOtorgado: 1_000_000, totalAPagar: 1_150_000, cuotaSemanal: 500_00, fechaInicio: '2026-08-10' } },
];

// Venta diaria base (centavos) y factor por día de semana (0 = domingo).
const SEMANA: Record<Rubro, number[]> = {
  lavadero: [1.4, 0.7, 0.8, 0.8, 0.9, 1.2, 1.6],
  salon: [0.0, 0.6, 0.9, 1.0, 1.1, 1.4, 1.6],
  restaurante: [1.5, 0.6, 0.8, 0.9, 1.0, 1.4, 1.7],
  ganaderia: [0.2, 1.1, 1.0, 1.0, 1.1, 1.2, 0.6],
  // D86: el comercio minorista vende más el fin de semana (excepto ferretería y librería); la salud, de lunes a viernes; el turismo, de viernes a domingo.
  colmado: [1.2, 0.8, 0.8, 0.9, 1.0, 1.4, 1.6],
  minimercado: [1.3, 0.8, 0.8, 0.9, 1.0, 1.4, 1.6],
  ferreteria: [0.3, 1.1, 1.1, 1.1, 1.1, 1.3, 1.0],
  ropa: [1.0, 0.6, 0.7, 0.8, 1.0, 1.5, 1.6],
  libreria: [0.4, 1.1, 1.0, 1.0, 1.0, 1.3, 1.0],
  farmacia: [0.8, 1.1, 1.0, 1.0, 1.0, 1.1, 1.0],
  clinica: [0.3, 1.2, 1.1, 1.1, 1.1, 1.0, 0.5],
  consultorio: [0.0, 1.2, 1.1, 1.1, 1.1, 1.0, 0.3],
  laboratorio: [0.2, 1.3, 1.2, 1.1, 1.1, 1.0, 0.4],
  optica: [0.2, 1.1, 1.1, 1.0, 1.1, 1.2, 0.9],
  hotel: [1.2, 0.7, 0.7, 0.8, 0.9, 1.5, 1.6],
  parador: [1.3, 0.6, 0.7, 0.8, 0.9, 1.5, 1.7],
  tours: [1.4, 0.6, 0.7, 0.8, 0.9, 1.5, 1.6],
  autos: [1.1, 0.8, 0.8, 0.9, 1.0, 1.4, 1.4],
};

/**
 * Temporada del turismo (D86): alta de diciembre a abril, baja el resto del año, con noviembre de transición.
 * Multiplica la venta diaria de los comercios `estacional`. Los datos van de mediados de agosto al 13 de diciembre:
 * agosto-octubre vende ~40% de la temporada alta, noviembre ~55% y desde el 1 de diciembre el 100%.
 */
export function temporada(fecha: FechaISO): number {
  const mes = Number(fecha.slice(5, 7));
  if (mes === 12 || mes <= 4) return 1;
  return mes === 11 || mes === 5 ? 0.55 : 0.4;
}
/** `estacional`: la venta sigue la `temporada` del turismo (D86). `criptoShare`: fracción de las ventas que se cobra en cripto (D84). Sin él, el comercio no usa cripto. */
const PERFIL: Record<string, { base: Centavos; semana: number[]; webShare: number; efectivoShare: number; criptoShare?: number; estacional?: boolean }> = {
  'c-lavadero':    { base: 650_00,  semana: [1.4, 0.7, 0.8, 0.8, 0.9, 1.2, 1.6], webShare: 0.10, efectivoShare: 0.45 },
  'c-salon':       { base: 520_00,  semana: [0.0, 0.6, 0.9, 1.0, 1.1, 1.4, 1.6], webShare: 0.25, efectivoShare: 0.30 },
  'c-restaurante': { base: 1400_00, semana: [1.5, 0.6, 0.8, 0.9, 1.0, 1.4, 1.7], webShare: 0.20, efectivoShare: 0.40 },
  'c-ganaderia':   { base: 900_00,  semana: [0.2, 1.1, 1.0, 1.0, 1.1, 1.2, 0.6], webShare: 0.05, efectivoShare: 0.20 },
  // D28: la semana y los medios de pago son los del rubro; cambia la escala (base) para fijar la cobertura de cada caso.
  'c-ganaderia-2':   { base: 800_00,  semana: SEMANA.ganaderia, webShare: 0.05, efectivoShare: 0.20 },
  'c-ganaderia-3':   { base: 600_00,  semana: SEMANA.ganaderia, webShare: 0.05, efectivoShare: 0.20 },
  'c-ganaderia-4':   { base: 700_00,  semana: SEMANA.ganaderia, webShare: 0.05, efectivoShare: 0.20 },
  'c-lavadero-2':    { base: 650_00,  semana: SEMANA.lavadero, webShare: 0.10, efectivoShare: 0.45 },
  'c-lavadero-3':    { base: 560_00,  semana: SEMANA.lavadero, webShare: 0.10, efectivoShare: 0.45 },
  'c-lavadero-4':    { base: 480_00,  semana: SEMANA.lavadero, webShare: 0.10, efectivoShare: 0.45 },
  'c-restaurante-2': { base: 1000_00, semana: SEMANA.restaurante, webShare: 0.20, efectivoShare: 0.40 },
  'c-restaurante-3': { base: 700_00,  semana: SEMANA.restaurante, webShare: 0.20, efectivoShare: 0.40 },
  'c-restaurante-4': { base: 1100_00, semana: SEMANA.restaurante, webShare: 0.20, efectivoShare: 0.40 },
  'c-salon-2':       { base: 480_00,  semana: SEMANA.salon, webShare: 0.25, efectivoShare: 0.30 },
  'c-salon-3':       { base: 400_00,  semana: SEMANA.salon, webShare: 0.25, efectivoShare: 0.30 },
  'c-salon-4':       { base: 560_00,  semana: SEMANA.salon, webShare: 0.25, efectivoShare: 0.30 },
  'c-ganaderia-5':   { base: 700_00,  semana: SEMANA.ganaderia, webShare: 0.05, efectivoShare: 0.20, criptoShare: 0.08 },
  'c-restaurante-5': { base: 1000_00, semana: SEMANA.restaurante, webShare: 0.20, efectivoShare: 0.40, criptoShare: 0.12 },
  'c-lavadero-5':    { base: 600_00,  semana: SEMANA.lavadero, webShare: 0.10, efectivoShare: 0.45, criptoShare: 0.06 },
  'c-salon-5':       { base: 500_00,  semana: SEMANA.salon, webShare: 0.25, efectivoShare: 0.30, criptoShare: 0.10 },
  // D86: sectores nuevos. Comercio minorista y salud cobran sobre todo en efectivo y tarjeta; el turismo vende por internet.
  'c-colmado':       { base: 380_00,  semana: SEMANA.colmado, webShare: 0.03, efectivoShare: 0.55 },
  'c-minimercado':   { base: 300_00,  semana: SEMANA.minimercado, webShare: 0.05, efectivoShare: 0.40 },
  'c-ferreteria':    { base: 450_00,  semana: SEMANA.ferreteria, webShare: 0.05, efectivoShare: 0.35 },
  'c-ropa':          { base: 600_00,  semana: SEMANA.ropa, webShare: 0.15, efectivoShare: 0.25, criptoShare: 0.08 },
  'c-farmacia':      { base: 700_00,  semana: SEMANA.farmacia, webShare: 0.05, efectivoShare: 0.25 },
  'c-clinica':       { base: 500_00,  semana: SEMANA.clinica, webShare: 0.10, efectivoShare: 0.20 },
  'c-consultorio':   { base: 280_00,  semana: SEMANA.consultorio, webShare: 0.10, efectivoShare: 0.30 },
  'c-optica':        { base: 450_00,  semana: SEMANA.optica, webShare: 0.10, efectivoShare: 0.20 },
  'c-hotel':         { base: 900_00,  semana: SEMANA.hotel, webShare: 0.35, efectivoShare: 0.10, estacional: true },
  'c-parador':       { base: 600_00,  semana: SEMANA.parador, webShare: 0.30, efectivoShare: 0.15, estacional: true },
  'c-autos':         { base: 700_00,  semana: SEMANA.autos, webShare: 0.40, efectivoShare: 0.10, estacional: true },
  'c-tours':         { base: 500_00,  semana: SEMANA.tours, webShare: 0.45, efectivoShare: 0.10, criptoShare: 0.12, estacional: true },
};

// Cuotas más recientes que cada comercio NO pagó (D28). Los 4 originales pagan todo a tiempo.
const PAGOS_OMITIDOS: Record<string, number> = { 'c-lavadero-3': 1, 'c-lavadero-4': 2, 'c-ferreteria': 2, 'c-autos': 2 };

// Productos de cada rubro con su peso. Cada comercio rota los pesos según su posición, para que no todos
// vendan lo mismo en primer lugar.
const CATALOGO: Record<Rubro, { producto: string; peso: number }[]> = {
  lavadero: [{ producto: 'Lavado básico', peso: 40 }, { producto: 'Lavado completo', peso: 30 }, { producto: 'Encerado', peso: 18 }, { producto: 'Limpieza de interior', peso: 12 }],
  salon: [{ producto: 'Corte de cabello', peso: 40 }, { producto: 'Tinte', peso: 25 }, { producto: 'Manicura', peso: 20 }, { producto: 'Peinado', peso: 15 }],
  restaurante: [{ producto: 'Almuerzo del día', peso: 40 }, { producto: 'Mofongo', peso: 28 }, { producto: 'Bebidas', peso: 20 }, { producto: 'Postres', peso: 12 }],
  ganaderia: [{ producto: 'Leche', peso: 45 }, { producto: 'Queso', peso: 25 }, { producto: 'Ganado en pie', peso: 20 }, { producto: 'Abono', peso: 10 }],
  // D86: solo lo que vende el comercio (productos y servicios); nunca datos de clientes ni de pacientes.
  colmado: [{ producto: 'Abarrotes', peso: 40 }, { producto: 'Bebidas', peso: 25 }, { producto: 'Pan y lácteos', peso: 20 }, { producto: 'Recargas y lotería', peso: 15 }],
  minimercado: [{ producto: 'Víveres', peso: 38 }, { producto: 'Carnes', peso: 24 }, { producto: 'Frutas y vegetales', peso: 22 }, { producto: 'Limpieza del hogar', peso: 16 }],
  ferreteria: [{ producto: 'Herramientas', peso: 30 }, { producto: 'Pintura', peso: 25 }, { producto: 'Plomería', peso: 25 }, { producto: 'Electricidad', peso: 20 }],
  ropa: [{ producto: 'Camisas y blusas', peso: 35 }, { producto: 'Pantalones', peso: 28 }, { producto: 'Calzado', peso: 22 }, { producto: 'Accesorios', peso: 15 }],
  libreria: [{ producto: 'Útiles escolares', peso: 40 }, { producto: 'Libros', peso: 30 }, { producto: 'Papelería', peso: 18 }, { producto: 'Fotocopias', peso: 12 }],
  farmacia: [{ producto: 'Medicamentos con receta', peso: 40 }, { producto: 'Medicamentos sin receta', peso: 25 }, { producto: 'Cuidado personal', peso: 20 }, { producto: 'Vitaminas', peso: 15 }],
  clinica: [{ producto: 'Consultas', peso: 40 }, { producto: 'Procedimientos menores', peso: 25 }, { producto: 'Vacunación', peso: 20 }, { producto: 'Chequeos', peso: 15 }],
  consultorio: [{ producto: 'Consulta general', peso: 45 }, { producto: 'Consulta de seguimiento', peso: 25 }, { producto: 'Procedimientos menores', peso: 20 }, { producto: 'Certificados', peso: 10 }],
  laboratorio: [{ producto: 'Análisis de sangre', peso: 40 }, { producto: 'Pruebas de orina', peso: 20 }, { producto: 'Cultivos', peso: 20 }, { producto: 'Estudios especiales', peso: 20 }],
  optica: [{ producto: 'Espejuelos', peso: 40 }, { producto: 'Lentes de contacto', peso: 25 }, { producto: 'Exámenes de la vista', peso: 20 }, { producto: 'Monturas', peso: 15 }],
  hotel: [{ producto: 'Habitaciones', peso: 55 }, { producto: 'Desayunos', peso: 18 }, { producto: 'Eventos', peso: 15 }, { producto: 'Servicios extra', peso: 12 }],
  parador: [{ producto: 'Hospedaje', peso: 40 }, { producto: 'Restaurante', peso: 35 }, { producto: 'Eventos', peso: 15 }, { producto: 'Excursiones', peso: 10 }],
  tours: [{ producto: 'Tour bioluminiscente', peso: 35 }, { producto: 'Excursión a El Yunque', peso: 30 }, { producto: 'Paseo en catamarán', peso: 22 }, { producto: 'Traslados', peso: 13 }],
  autos: [{ producto: 'Alquiler diario', peso: 55 }, { producto: 'Alquiler semanal', peso: 25 }, { producto: 'Seguro', peso: 12 }, { producto: 'Entrega en aeropuerto', peso: 8 }],
};

function elegirProducto(rubro: Rubro, posicion: number, r: number): string {
  const catalogo = CATALOGO[rubro];
  const rotacion = posicion % catalogo.length;
  const peso = (i: number) => catalogo[(i + rotacion) % catalogo.length]!.peso;
  const total = catalogo.reduce((s, _, i) => s + peso(i), 0);
  let acumulado = 0;
  for (let i = 0; i < catalogo.length; i++) {
    acumulado += peso(i);
    if (r * total < acumulado) return catalogo[i]!.producto;
  }
  return catalogo[catalogo.length - 1]!.producto;
}

/** Hash de transacción simulado (0x + 64 hexadecimales). Determinístico; no corresponde a ninguna blockchain real. */
function hashSimulado(r: () => number): string {
  let hex = '';
  for (let i = 0; i < 8; i++) hex += Math.floor(r() * 0x100000000).toString(16).padStart(8, '0');
  return `0x${hex}`;
}

// PRNG mulberry32: determinístico y sin dependencias.
function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generar(): { ventas: Venta[]; depositos: Deposito[]; transferencias: TransferenciaCripto[] } {
  const ventas: Venta[] = [];
  const depositos: Deposito[] = [];
  const transferencias: TransferenciaCripto[] = [];
  const inicio = sumarDias(FECHA_FIN, -(DIAS - 1));

  CLIENTES.forEach((cliente, ci) => {
    const perfil = PERFIL[cliente.id]!;
    const rnd = prng(1000 + ci);
    // Aparte de `rnd` a propósito: los productos no deben consumir números del flujo que fija montos y fechas.
    const rndProducto = prng(7000 + ci);
    // Idem para el cripto (D84): activo, hash y cuáles transferencias no llegan.
    const rndCripto = prng(9000 + ci);
    let nCripto = 0;
    let efectivoSemana = 0;
    let n = 0;

    for (let i = 0; i < DIAS; i++) {
      const fecha = sumarDias(inicio, i);
      const dow = diaSemana(fecha);
      const diasAlFinal = DIAS - 1 - i;

      // Lunes: depósito del efectivo de la semana anterior.
      if (dow === 1 && efectivoSemana > 0) {
        let monto = efectivoSemana;
        if (cliente.id === 'c-restaurante' && diasAlFinal < 21) monto = Math.round(monto * 0.75);
        depositos.push({ id: `${cliente.id}-d${depositos.length}`, clienteId: cliente.id, fecha, monto, origen: 'efectivo' });
        efectivoSemana = 0;
      }

      let factor = perfil.semana[dow]! * (0.85 + rnd() * 0.3);
      if (perfil.estacional) factor *= temporada(fecha); // D86
      if (cliente.id === 'c-salon' && diasAlFinal < 14) factor *= 0.6;
      if (cliente.id === 'c-ganaderia-4' && diasAlFinal < 14) factor *= 0.6; // D36: saldado, pero con caída de ventas
      const totalDia = Math.round(perfil.base * factor);
      if (totalDia <= 0) continue;

      // Partir el total del día en 3-8 ventas.
      const cantidad = 3 + Math.floor(rnd() * 6);
      let restante = totalDia;
      let tarjetasDia = 0;
      for (let k = 0; k < cantidad; k++) {
        const monto = k === cantidad - 1 ? restante : Math.max(1, Math.round((totalDia / cantidad) * (0.6 + rnd() * 0.8)));
        const montoFinal = Math.min(monto, restante);
        if (montoFinal <= 0) break;
        restante -= montoFinal;
        const r = rnd();
        const canal = r < perfil.webShare ? 'web' : 'caja';
        const medioBanco = canal === 'web' ? 'online' : rnd() < perfil.efectivoShare / (1 - perfil.webShare) ? 'efectivo' : 'tarjeta';
        // El cripto reemplaza parte de lo que sería tarjeta u online; `criptoShare` ya es sobre el total, de ahí la división.
        const esCripto = perfil.criptoShare !== undefined && medioBanco !== 'efectivo' && rndCripto() < perfil.criptoShare / (1 - perfil.efectivoShare);
        const medio = esCripto ? 'cripto' : medioBanco;
        const activo: ActivoCripto | undefined = esCripto ? (rndCripto() < 0.7 ? 'USDC' : 'USDT') : undefined;
        ventas.push({
          id: `${cliente.id}-v${n++}`, clienteId: cliente.id, fecha, monto: montoFinal, canal, medio, producto: elegirProducto(cliente.rubro, ci, rndProducto()),
          ...(activo === undefined ? {} : { activo }),
        });
        if (activo !== undefined) {
          // Lo cobrado llega a la billetera el mismo día. El faltante de la demo: ~1 de cada 3 no llega en las últimas 4 semanas.
          const noLlega = cliente.id === 'c-restaurante-5' && diasAlFinal < 28 && nCripto % 3 === 0;
          nCripto++;
          const hash = hashSimulado(rndCripto);
          if (!noLlega) transferencias.push({ id: `${cliente.id}-t${transferencias.length}`, clienteId: cliente.id, fecha, monto: montoFinal, activo, hash });
        } else if (medio === 'efectivo') efectivoSemana += montoFinal;
        else tarjetasDia += montoFinal;
      }

      // Liquidación de tarjetas/online al día siguiente, neta de comisión (si cae dentro del período).
      if (tarjetasDia > 0 && diasAlFinal > 0) {
        depositos.push({
          id: `${cliente.id}-d${depositos.length}`, clienteId: cliente.id, fecha: sumarDias(fecha, 1),
          monto: Math.round(tarjetasDia * (1 - COMISION_TARJETA)), origen: 'liquidacion_tarjetas',
        });
      }
    }
  });

  return { ventas, depositos, transferencias };
}

/** Una cuota por semana desde la fecha de inicio, hasta el corte; los atrasos se omiten desde el final (D28). */
function generarPagos(): Pago[] {
  const pagos: Pago[] = [];
  CLIENTES.forEach((cliente, ci) => {
    const rndHash = prng(9800 + ci);
    const { cuotaSemanal, totalAPagar, fechaInicio } = cliente.prestamo;
    const cuotas = Math.ceil(totalAPagar / cuotaSemanal);
    const vencidas: FechaISO[] = [];
    for (let k = 1; k <= cuotas && sumarDias(fechaInicio, 7 * k) <= FECHA_FIN; k++) vencidas.push(sumarDias(fechaInicio, 7 * k));
    const pagadas = vencidas.slice(0, vencidas.length - (PAGOS_OMITIDOS[cliente.id] ?? 0));
    let acumulado = 0;
    pagadas.forEach((fecha, i) => {
      const monto = Math.min(cuotaSemanal, totalAPagar - acumulado);
      acumulado += monto;
      // D84: los comercios con cripto pagan una de cada tres cuotas en USDC (simulado).
      const cripto = PERFIL[cliente.id]?.criptoShare !== undefined && i % 3 === 1 ? { activo: 'USDC' as const, hash: hashSimulado(rndHash) } : undefined;
      pagos.push({ id: `${cliente.id}-p${i}`, clienteId: cliente.id, fecha, monto, ...(cripto === undefined ? {} : { cripto }) });
    });
  });
  return pagos;
}

export const DATOS = generar();
export const PAGOS = generarPagos();
