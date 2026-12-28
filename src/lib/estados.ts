import type { Estado, Modalidad, Pedido } from "./tipos";

const TRANSICIONES: Record<Estado, Estado[]> = {
  pendiente_pago: ["pagado", "pago_fallido"],
  pago_fallido: ["pagado"],
  pagado: ["aceptado", "rechazado"],
  aceptado: ["en_preparacion", "cancelado"],
  en_preparacion: ["listo", "cancelado"],
  listo: ["en_camino", "entregado", "cancelado"],
  en_camino: ["entregado", "entrega_fallida"],
  rechazado: [],
  entregado: [],
  // La comida puede volver al local y entregarse ahí.
  entrega_fallida: ["entregado", "cancelado"],
  cancelado: [],
};

export function puedePasar(desde: Estado, hacia: Estado, modalidad: Modalidad): boolean {
  if (!TRANSICIONES[desde].includes(hacia)) return false;
  // Un retiro nunca sale a la calle y un despacho no se entrega en el mesón.
  if (desde === "listo" && hacia !== "cancelado") return hacia === (modalidad === "retiro" ? "entregado" : "en_camino");
  return true;
}

/** Un despacho listo que Uber no pudo tomar: caja decide si insiste, lo pasa a retiro o lo cancela. */
export function sinReparto(p: Pedido): boolean {
  return (
    p.estado === "listo" && p.modalidad === "despacho" && (p.reparto?.estado === "error" || p.reparto?.estado === "cancelado")
  );
}

export const porAceptar = (p: Pedido) => p.estado === "pagado";

/** El estado en que cocina tenía un pedido cuando caja lo canceló, o `null` si no lo tenía. */
export function canceladoEnCocina(p: Pedido): "aceptado" | "en_preparacion" | null {
  if (p.estado !== "cancelado") return null;
  const previo = p.historial.at(-2)?.estado;
  return previo === "aceptado" || previo === "en_preparacion" ? previo : null;
}

/** Después de aceptar, mientras ningún repartidor tenga el pedido a cargo. */
export function puedeCancelar(p: Pedido): boolean {
  return ["aceptado", "en_preparacion", "entrega_fallida"].includes(p.estado) || sinReparto(p);
}

/** Ya se pidió el repartidor y todavía no entrega. */
export function enReparto(p: Pedido): boolean {
  if (p.modalidad !== "despacho" || !p.reparto || sinReparto(p)) return false;
  return p.estado === "listo" || p.estado === "en_camino";
}

/** Lo que se devuelve al comensal: todo si el pedido no siguió, o el envío si terminó en retiro. */
export function montoReembolso(p: Pedido): number {
  if (p.estado === "rechazado" || p.estado === "cancelado") return p.total;
  return p.modalidad === "retiro" ? p.envio : 0;
}

/** El próximo trámite que falta con TUU o la boleta. Primero va la plata del comensal. */
export function pendienteDe(p: Pedido): "reembolso" | "boleta" | "nota_credito" | null {
  if (["pendiente_pago", "pago_fallido", "pagado"].includes(p.estado)) return null;
  if (montoReembolso(p) > 0 && !p.reembolsoId) return "reembolso";
  if (!p.boletaFolio) return p.estado === "rechazado" || p.estado === "cancelado" ? null : "boleta";
  return montoReembolso(p) > 0 && !p.notaCreditoFolio ? "nota_credito" : null;
}

/** Todo lo que necesita una acción de caja, sin importar su estado. */
export function esperaCaja(p: Pedido): boolean {
  if (pendienteDe(p) || sinReparto(p)) return true;
  return p.estado === "pagado" || p.estado === "entrega_fallida" || (p.estado === "listo" && p.modalidad === "retiro");
}
