import { createHash, randomUUID } from "node:crypto";
import type { Boletas, Pagos, Reparto } from "./tipos";

export const TARIFA_SIMULADA = 3500;

export const pagosSimulados: Pagos = {
  async reembolsar(pagoId) {
    return { id: `reembolso_${pagoId}` };
  },
};

// Sale del pedido para que un reintento devuelva el mismo folio.
const folio = (clave: string) =>
  String(100_000 + (createHash("sha256").update(clave).digest().readUInt32BE() % 900_000));

export const boletasSimuladas: Boletas = {
  async emitir({ pedidoId }) {
    return { folio: folio(`boleta-${pedidoId}`) };
  },
  async notaCredito({ pedidoId }) {
    return { folio: folio(`nota-${pedidoId}`) };
  },
};

export const repartoSimulado: Reparto = {
  nombre: "simulado",
  async cotizar() {
    return {
      id: `sim_${randomUUID()}`,
      proveedor: "simulado",
      monto: TARIFA_SIMULADA,
      expira: new Date(Date.now() + 15 * 60_000).toISOString(),
    };
  },
  async solicitar({ claveIdempotencia }) {
    return {
      id: `sim_${claveIdempotencia}`,
      estado: "hacia_restaurante",
      repartidor: "Matías (simulado)",
      seguimientoUrl: null,
    };
  },
  async consultar() {
    return null;
  },
};
