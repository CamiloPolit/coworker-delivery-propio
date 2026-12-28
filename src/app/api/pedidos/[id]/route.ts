import { responder, servicio } from "@/lib/contexto";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return responder(async () => {
    await servicio().sincronizarReparto();
    return servicio().pedido(id);
  });
}
