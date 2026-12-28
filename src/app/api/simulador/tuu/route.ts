import { randomUUID } from "node:crypto";
import { POST as webhook } from "@/app/api/pagos/webhook/route";
import { leerCuerpo, responder, servicio } from "@/lib/contexto";
import { ErrorNegocio } from "@/lib/errores";
import { firmar } from "@/lib/firma";

/** Hace de TUU: decide el resultado y avisa por el mismo webhook que usaría la pasarela real. */
export async function POST(request: Request) {
  return responder(async () => {
    const { pedidoId, resultado } = await leerCuerpo(request);
    if (resultado !== "aprobado" && resultado !== "rechazado") throw new ErrorNegocio("datos_invalidos");
    const pedido = servicio().pedido(pedidoId);
    // Una pasarela real tampoco dejaría pagar de nuevo una orden ya pagada.
    if (pedido.estado !== "pendiente_pago" && pedido.estado !== "pago_fallido") throw new ErrorNegocio("transicion_invalida");
    const cuerpo = JSON.stringify({
      id: randomUUID(),
      pedidoId,
      pagoId: `tuu_${randomUUID()}`,
      monto: pedido.total,
      resultado,
    });
    // Llamada directa: por red, otro programa en el mismo puerto podría recibir el aviso.
    const respuesta = await webhook(
      new Request(new URL("/api/pagos/webhook", request.url), {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-firma": firmar(cuerpo) },
        body: cuerpo,
      }),
    );
    if (!respuesta.ok) throw new Error(`El webhook respondió ${respuesta.status}`);
    return { resultado };
  });
}
