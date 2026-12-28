"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useState } from "react";
import { codigoError, pedir, useDatos } from "@/componentes/api";
import { ProveedorIdioma, SelectorIdioma, useIdioma } from "@/componentes/idioma";
import { textoError } from "@/componentes/textos";
import { Aviso, Boton, pesos } from "@/componentes/ui";
import type { Pedido } from "@/lib/tipos";

export default function Pagina({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = use(params);
  return (
    <ProveedorIdioma pantalla="comensal">
      <Pasarela slug={slug} id={id} />
    </ProveedorIdioma>
  );
}

function Pasarela({ slug, id }: { slug: string; id: string }) {
  const { t, idioma } = useIdioma();
  const router = useRouter();
  const { datos: pedido, error } = useDatos<Pedido>(`/api/pedidos/${id}`);
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);

  async function resolver(resultado: "aprobado" | "rechazado") {
    setOcupado(true);
    try {
      await pedir("/api/simulador/tuu", { pedidoId: id, resultado });
      router.replace(`/r/${slug}/pedido/${id}`);
    } catch (e) {
      setFallo(codigoError(e));
      setOcupado(false);
    }
  }

  const problema = error ?? fallo;
  const sinPagar = pedido?.estado === "pendiente_pago" || pedido?.estado === "pago_fallido";
  return (
    <main className="mx-auto min-h-dvh max-w-md space-y-6 bg-white p-6">
      <div className="flex items-start justify-between gap-3">
        <h1 className="text-xl font-bold">{t("pasarela")}</h1>
        <SelectorIdioma />
      </div>
      <p className="rounded-md bg-ambar/15 px-3 py-2 text-sm">{t("pasarelaAviso")}</p>
      {problema && <Aviso>{textoError(idioma, problema)}</Aviso>}
      {pedido && !sinPagar && (
        <>
          <p className="font-semibold">{t("yaPagado")}</p>
          <Link href={`/r/${slug}/pedido/${id}`} className="block rounded-md bg-jade px-4 py-3 text-center font-semibold text-white">{t("verEstado")}</Link>
        </>
      )}
      {pedido && sinPagar && (
        <>
          <div>
            <p className="text-gris">{t("aPagar")}</p>
            <p className="text-4xl font-bold tabular-nums">{pesos(pedido.total)}</p>
          </div>
          <div className="grid gap-3">
            <Boton disabled={ocupado} onClick={() => resolver("aprobado")}>{t("aprobar")}</Boton>
            <Boton variante="peligro" disabled={ocupado} onClick={() => resolver("rechazado")}>{t("rechazarPago")}</Boton>
          </div>
        </>
      )}
    </main>
  );
}
