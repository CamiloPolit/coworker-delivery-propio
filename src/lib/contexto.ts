import { join } from "node:path";
import { abrirDb } from "./db";
import { ErrorNegocio } from "./errores";
import { boletasSimuladas, pagosSimulados, repartoSimulado } from "./proveedores/simulados";
import { credencialesUber, UberDirect } from "./proveedores/uber-direct";
import { ServicioPedidos } from "./servicio";

// En desarrollo Next recarga los módulos; el servicio se guarda fuera para no abrir la base muchas veces.
const global = globalThis as { servicioPedidos?: ServicioPedidos };

export function servicio(): ServicioPedidos {
  if (!global.servicioPedidos) {
    const uber = process.env.REPARTO === "simulado" ? null : credencialesUber(process.env);
    global.servicioPedidos = new ServicioPedidos({
      db: abrirDb(join(process.cwd(), "data", "coworker.db")),
      pagos: pagosSimulados,
      boletas: boletasSimuladas,
      reparto: uber ? new UberDirect(uber) : repartoSimulado,
    });
  }
  return global.servicioPedidos;
}

/** El cuerpo de la solicitud, siempre como objeto: `null` o un número también son JSON válido. */
export async function leerCuerpo(request: Request) {
  const cuerpo = await request.json();
  if (typeof cuerpo !== "object" || cuerpo === null) throw new ErrorNegocio("datos_invalidos");
  return cuerpo;
}

export async function responder(fn: () => unknown): Promise<Response> {
  try {
    return Response.json(await fn());
  } catch (error) {
    if (error instanceof ErrorNegocio) return Response.json({ error: error.codigo }, { status: error.http });
    if (error instanceof SyntaxError) return Response.json({ error: "datos_invalidos" }, { status: 400 });
    console.error(error);
    return Response.json({ error: "interno" }, { status: 500 });
  }
}
