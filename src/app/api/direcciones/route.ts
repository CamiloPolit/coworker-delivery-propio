import { responder } from "@/lib/contexto";
import { buscarDirecciones } from "@/lib/direcciones";

export async function GET(request: Request) {
  return responder(() => buscarDirecciones(new URL(request.url).searchParams.get("q") ?? ""));
}
