import { leerCuerpo, responder, servicio } from "@/lib/contexto";

type Contexto = { params: Promise<{ slug: string }> };

export async function GET(_: Request, { params }: Contexto) {
  const { slug } = await params;
  return responder(async () => {
    await servicio().sincronizarReparto();
    return servicio().pedidos(slug);
  });
}

export async function POST(request: Request, { params }: Contexto) {
  const { slug } = await params;
  return responder(async () => servicio().crearPedido(slug, await leerCuerpo(request)));
}
