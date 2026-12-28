"use client";

import Link from "next/link";
import { use } from "react";
import { useDatos, type Tienda } from "@/componentes/api";
import { ProveedorIdioma, SelectorIdioma, useIdioma } from "@/componentes/idioma";
import { ESTADOS, MOTIVOS, REPARTO, textoError } from "@/componentes/textos";
import { Aviso, Direccion, hora, Items, pesos } from "@/componentes/ui";
import { enReparto, montoReembolso, sinReparto } from "@/lib/estados";
import type { Estado, Pedido } from "@/lib/tipos";

const PASOS: Estado[] = ["pagado", "aceptado", "en_preparacion", "listo", "en_camino", "entregado"];
const PROBLEMAS: Estado[] = ["pago_fallido", "rechazado", "entrega_fallida", "cancelado"];

export default function Pagina({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = use(params);
  return (
    <ProveedorIdioma pantalla="comensal">
      <Seguimiento slug={slug} id={id} />
    </ProveedorIdioma>
  );
}

function Seguimiento({ slug, id }: { slug: string; id: string }) {
  const { t, idioma } = useIdioma();
  const { datos: pedido, error } = useDatos<Pedido>(`/api/pedidos/${id}`, 1500);
  const { datos: tienda } = useDatos<Tienda>(`/api/r/${slug}`);
  const inicio = `/r/${slug}`;

  if (!pedido) return <div className="p-4">{error ? <Aviso>{textoError(idioma, error)}</Aviso> : t("cargando")}</div>;

  const problema = PROBLEMAS.includes(pedido.estado);
  const sinPagar = pedido.estado === "pendiente_pago" || pedido.estado === "pago_fallido";
  const reembolso = sinPagar ? 0 : montoReembolso(pedido);
  const horas = new Map(pedido.historial.map((h) => [h.estado, h.fecha]));
  const pasos = PASOS.filter((p) => p !== "en_camino" || pedido.modalidad === "despacho");

  return (
    <main className="mx-auto min-h-dvh max-w-2xl space-y-6 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-gris">{tienda && `${idioma === "zh" ? tienda.restaurante.nombreZh : tienda.restaurante.nombre} · `}{t("pedido")} {pedido.numero}</p>
        <SelectorIdioma />
      </div>
      {error && <Aviso>{t("sinConexion")}</Aviso>}
      <div aria-live="polite">
        <h1 className={`text-3xl font-bold ${problema ? "text-teja" : "text-jade"}`}>{ESTADOS[idioma][pedido.estado]}</h1>
        {pedido.motivoRechazo && <p className="mt-1">{MOTIVOS[idioma][pedido.motivoRechazo]}</p>}
        {pedido.estado === "listo" && pedido.modalidad === "retiro" && tienda && (
          <p className="mt-1">{t("retiraEn")} <strong><Direccion direccion={tienda.restaurante.direccion} /></strong></p>
        )}
        {reembolso > 0 && (
          <p className="mt-1">{t(pedido.reembolsoId ? "reembolso" : "reembolsoPendiente")}: <strong className="tabular-nums">{pesos(reembolso)}</strong></p>
        )}
        {pedido.estado === "listo" && pedido.modalidad === "despacho" && pedido.reparto && (
          <p className="mt-1">{sinReparto(pedido) ? t("repartoDemorado") : REPARTO[idioma][pedido.reparto.estado]}</p>
        )}
      </div>

      {sinPagar && (
        <Link href={`${inicio}/pagar/${id}`} className="block rounded-md bg-jade px-4 py-3 text-center font-semibold text-white">
          {t(pedido.estado === "pago_fallido" ? "reintentarPago" : "irAPagar")}
        </Link>
      )}

      {!sinPagar && pedido.estado !== "rechazado" && pedido.estado !== "cancelado" && (
        <ol>
          {pasos.map((paso, i) => {
            const fecha = horas.get(paso);
            return (
              <li key={paso} className="relative flex gap-3 pb-5 last:pb-0">
                {i < pasos.length - 1 && <span aria-hidden className={`absolute top-5 -bottom-1 left-[7px] w-0.5 ${horas.has(pasos[i + 1]) ? "bg-jade" : "bg-linea"}`} />}
                <span aria-hidden className={`mt-1 size-4 shrink-0 rounded-full border-2 ${fecha ? "border-jade bg-jade" : "border-linea bg-white"}`} />
                <span className={`flex-1 ${fecha ? "font-semibold" : "text-gris"}`}>{ESTADOS[idioma][paso]}</span>
                {fecha && <time dateTime={fecha} className="text-sm text-gris tabular-nums">{hora(fecha)}</time>}
              </li>
            );
          })}
        </ol>
      )}

      {enReparto(pedido) && pedido.reparto?.seguimientoUrl && (
        <a href={pedido.reparto.seguimientoUrl} target="_blank" rel="noreferrer" className="inline-block text-jade underline">{t("seguirMapa")}</a>
      )}

      <section className="space-y-2 border-t border-linea pt-4">
        <Items pedido={pedido} conPrecio />
        {pedido.envio > 0 && <p className="flex justify-between"><span>{t("envio")}</span><span className="tabular-nums">{pesos(pedido.envio)}</span></p>}
        <p className="flex justify-between text-lg font-bold"><span>{t("total")}</span><span className="tabular-nums">{pesos(pedido.total)}</span></p>
        {pedido.boletaFolio && <p className="text-sm text-gris">{t("boleta")} {pedido.boletaFolio}</p>}
        {pedido.notaCreditoFolio && <p className="text-sm text-gris">{t("notaCredito")} {pedido.notaCreditoFolio}</p>}
      </section>
      {!sinPagar && <Link href={inicio} className="inline-block text-jade underline">{t("pedirOtraVez")}</Link>}
    </main>
  );
}
