import { responder, servicio } from "@/lib/contexto";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return responder(async () => servicio().cotizar(slug, await request.json()));
}
