"use client";

import { use, useEffect, useRef, useState } from "react";
import { useDatos, usePedidos, type Tienda } from "@/componentes/api";
import { TONOS_NUEVO, useAvisoSonoro } from "@/componentes/aviso-sonoro";
import { coincide } from "@/componentes/busqueda";
import { ProveedorIdioma, useIdioma } from "@/componentes/idioma";
import { ESTADOS, REPARTO } from "@/componentes/textos";
import { Boton, Columna, dia, Direccion, EnlacePuesto, hora, Items, Puesto, Tarjeta } from "@/componentes/ui";
import { enReparto, esperaCaja, porAceptar } from "@/lib/estados";
import type { Direccion as TipoDireccion, Estado, Pedido } from "@/lib/tipos";

const MAXIMO_TERMINADOS = 10;
const PASOS_REPARTO: Estado[] = ["listo", "en_camino", "entregado", "entrega_fallida"];

export default function Pagina({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  return (
    <ProveedorIdioma pantalla="caja">
      <Despachos slug={slug} />
    </ProveedorIdioma>
  );
}

function Despachos({ slug }: { slug: string }) {
  const { t, idioma } = useIdioma();
  const { datos: tienda } = useDatos<Tienda>(`/api/r/${slug}`);
  const { pedidos, error, fallo, ocupado, ejecutar } = usePedidos(slug);
  useAvisoSonoro(pedidos, porAceptar, TONOS_NUEVO);
  const [busqueda, setBusqueda] = useState("");
  const [abiertoId, setAbiertoId] = useState<string | null>(null);
  const abierto = pedidos?.find((p) => p.id === abiertoId);
  const encontrados = (pedidos ?? []).filter((p) => coincide(p, busqueda));
  const despachos = encontrados.filter(enReparto);
  const porRetirar = despachos.filter((p) => p.estado === "listo");
  const enRuta = despachos.filter((p) => p.estado === "en_camino");

  const terminados = encontrados
    .filter((p) => p.modalidad === "despacho" && (p.estado === "entregado" || p.estado === "entrega_fallida"))
    .sort((a, b) => b.historial.at(-1)!.fecha.localeCompare(a.historial.at(-1)!.fecha))
    .slice(0, busqueda.trim() ? undefined : MAXIMO_TERMINADOS);

  const tarjeta = (p: Pedido) => (
    <Tarjeta key={p.id} pedido={p} urgente={p.estado === "listo"} alAbrir={() => setAbiertoId(p.id)}>
      <p className="font-semibold text-jade">{REPARTO[idioma][p.reparto!.estado]}</p>
      {p.reparto!.repartidor && <p className="text-sm text-gris">{p.reparto!.repartidor}</p>}
      {p.estado === "listo" && tienda && (
        <p className="text-sm"><span className="block text-gris">{t("retirarEn")}</span><Direccion direccion={tienda.restaurante.direccion} /></p>
      )}
      <p className="text-sm">
        <span className="block text-gris">{t("entregarEn")}</span>
        <Direccion direccion={p.direccion!} />
        <span className="block">{p.comensal} · {p.telefono}</span>
      </p>
      {p.reparto!.proveedor === "simulado" && (
        <Boton className="relative w-full" disabled={ocupado === p.id} onClick={() => ejecutar(p, { accion: "avanzar_reparto" })}>
          {t(p.estado === "listo" ? "simularRetiro" : "simularEntrega")}
        </Boton>
      )}
    </Tarjeta>
  );

  return (
    <Puesto
      titulo="despachos"
      error={error}
      fallo={fallo}
      enlace={<EnlacePuesto href={`/r/${slug}/caja`} texto={t("volverCaja")} cantidad={(pedidos ?? []).filter(esperaCaja).length} alerta />}
    >
      {tienda && <p className="text-sm text-gris">{t(tienda.reparto === "uber" ? "modoUber" : "modoSimulado")}</p>}
      <input type="search" aria-label={t("buscarPedido")} placeholder={t("buscarPedido")} value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Columna titulo={t("porRetirar")} cantidad={porRetirar.length} vacio={busqueda.trim() ? t("sinResultados") : t("sinRepartos")}>{porRetirar.map(tarjeta)}</Columna>
        <Columna titulo={t("enRuta")} cantidad={enRuta.length} vacio={busqueda.trim() ? t("sinResultados") : undefined}>{enRuta.map(tarjeta)}</Columna>
      </div>
      {terminados.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold">{t("ultimosDespachos")}</h2>
          <ul className="divide-y divide-linea rounded-lg border border-linea bg-white">
            {terminados.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  aria-label={`${t("verDetalle")} ${p.numero}`}
                  onClick={() => setAbiertoId(p.id)}
                  className="flex w-full cursor-pointer items-baseline gap-3 px-3 py-2 text-left hover:bg-niebla"
                >
                  <strong className="tabular-nums">{p.numero}</strong>
                  <span className="min-w-0 flex-1 text-sm"><Direccion direccion={p.direccion!} /></span>
                  <span className="text-right text-sm">
                    <span className={`block font-semibold ${p.estado === "entregado" ? "text-jade" : "text-teja"}`}>{ESTADOS[idioma][p.estado]}</span>
                    <span className="text-gris tabular-nums">{dia(p.historial.at(-1)!.fecha, idioma)}, {hora(p.historial.at(-1)!.fecha)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {abierto && tienda && <Detalle pedido={abierto} local={tienda.restaurante.direccion} cerrar={() => setAbiertoId(null)} />}
    </Puesto>
  );
}

/** Sin precios: aquí importa qué lleva y a dónde va; los cobros se revisan en caja. */
function Detalle({ pedido: p, local, cerrar }: { pedido: Pedido; local: TipoDireccion; cerrar: () => void }) {
  const { t, idioma } = useIdioma();
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => dialogo.current?.showModal(), []);
  const pasos = p.historial.filter((h) => PASOS_REPARTO.includes(h.estado));

  return (
    <dialog
      ref={dialogo}
      aria-labelledby="detalle-numero"
      onClose={cerrar}
      // El fondo es parte del propio diálogo: un clic directo sobre él es un clic afuera.
      onClick={(e) => e.target === e.currentTarget && dialogo.current?.close()}
      className="m-auto max-h-[90dvh] w-[min(28rem,calc(100%-2rem))] overflow-y-auto rounded-lg bg-white text-tinta backdrop:bg-tinta/60"
    >
      <div className="space-y-4 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="detalle-numero" className="text-2xl font-bold tabular-nums">{t("pedido")} {p.numero}</h2>
            <p className={`font-semibold ${p.estado === "entrega_fallida" ? "text-teja" : "text-jade"}`}>{ESTADOS[idioma][p.estado]}</p>
          </div>
          <Boton variante="suave" onClick={() => dialogo.current?.close()}>{t("cerrar")}</Boton>
        </div>
        {p.nota && <p className="rounded bg-ambar/15 px-2 py-1">{p.nota}</p>}
        <dl className="space-y-2">
          <div><dt className="text-sm text-gris">{t("retirarEn")}</dt><dd><Direccion direccion={local} /></dd></div>
          <div><dt className="text-sm text-gris">{t("entregarEn")}</dt><dd><Direccion direccion={p.direccion!} /></dd></div>
          <div><dt className="text-sm text-gris">{t("comensal")}</dt><dd>{p.comensal} · <a href={`tel:${p.telefono}`} className="underline">{p.telefono}</a></dd></div>
          {p.reparto?.repartidor && <div><dt className="text-sm text-gris">{t("repartidor")}</dt><dd>{p.reparto.repartidor}</dd></div>}
        </dl>
        <div className="border-t border-linea pt-3"><Items pedido={p} /></div>
        <ol className="border-t border-linea pt-3 text-sm">
          {pasos.map((h) => (
            <li key={h.estado} className="flex justify-between"><span>{ESTADOS[idioma][h.estado]}</span><time dateTime={h.fecha} className="text-gris tabular-nums">{dia(h.fecha, idioma)}, {hora(h.fecha)}</time></li>
          ))}
        </ol>
        {p.reparto?.seguimientoUrl && <a href={p.reparto.seguimientoUrl} target="_blank" rel="noreferrer" className="inline-block text-jade underline">{t("verEnUber")}</a>}
      </div>
    </dialog>
  );
}
