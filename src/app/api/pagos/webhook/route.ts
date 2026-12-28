import { responder, servicio } from "@/lib/contexto";
import { ErrorNegocio } from "@/lib/errores";
import { firmaValida } from "@/lib/firma";

export async function POST(request: Request) {
  return responder(async () => {
    const cuerpo = await request.text();
    if (!firmaValida(cuerpo, request.headers.get("x-firma") ?? "")) throw new ErrorNegocio("firma_invalida");
    servicio().registrarPago(JSON.parse(cuerpo));
    return { recibido: true };
  });
}
