import { leerCuerpo, responder, servicio } from "@/lib/contexto";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  return responder(async () => servicio().ejecutar(slug, id, await leerCuerpo(request)));
}
