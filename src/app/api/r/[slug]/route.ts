import { responder, servicio } from "@/lib/contexto";

export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return responder(() => ({
    restaurante: servicio().restaurante(slug),
    carta: servicio().carta(slug),
    reparto: servicio().proveedorReparto,
  }));
}
