"use client";

import { use, useEffect, useRef, useState, type MouseEvent } from "react";
import { usePedidos } from "@/componentes/api";
import { TONOS_NUEVO, useAvisoSonoro } from "@/componentes/aviso-sonoro";
import { coincide } from "@/componentes/busqueda";
import { ProveedorIdioma, useIdioma } from "@/componentes/idioma";
import { ESTADOS, MOTIVOS, REPARTO, type Clave } from "@/componentes/textos";
import { Aviso, Boton, Direccion, EnlacePuesto, Items, minutosDesde, pesos, Puesto } from "@/componentes/ui";
import { enReparto, esperaCaja, montoReembolso, pendienteDe, porAceptar, puedeCancelar, sinReparto } from "@/lib/estados";
import type { Accion } from "@/lib/servicio";
import type { Estado, Modalidad, MotivoRechazo, Pedido } from "@/lib/tipos";

type Vista = "por_atender" | "en_curso" | "terminados";

const TRAMITES = { reembolso: "reembolsoPendiente", boleta: "boletaPendiente", nota_credito: "notaCreditoPendiente" } as const;

const VISTAS: { id: Vista; titulo: Clave; vacio: Clave }[] = [
  { id: "por_atender", titulo: "porAtender", vacio: "nadaPorAtender" },
  { id: "en_curso", titulo: "enCurso", vacio: "nada" },
  { id: "terminados", titulo: "terminados", vacio: "nada" },
];
const FINALES: Estado[] = ["entregado", "rechazado", "cancelado"];
const CON_PROBLEMA: Estado[] = ["rechazado", "entrega_fallida", "cancelado"];
const ESPERA_LARGA_MIN = 10;
const PAUSA_TRAS_ACCION_MS = 1_500;

export default function Pagina({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  return (
    <ProveedorIdioma pantalla="caja">
      <Caja slug={slug} />
    </ProveedorIdioma>
  );
}

function vistaDe(p: Pedido): Vista {
  if (esperaCaja(p)) return "por_atender";
  return FINALES.includes(p.estado) ? "terminados" : "en_curso";
}

function Caja({ slug }: { slug: string }) {
  const { t } = useIdioma();
  const { pedidos, error, fallo, ocupado, ejecutar } = usePedidos(slug);
  const [vista, setVista] = useState<Vista>("por_atender");
  const [modalidad, setModalidad] = useState<Modalidad | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [elegidoId, setElegidoId] = useState<string | null>(null);
  const [atendidoId, setAtendidoId] = useState<string | null>(null);
  const [vistoId, setVistoId] = useState<string | null>(null);
  const toques = useRef(0);
  useAvisoSonoro(pedidos, porAceptar, TONOS_NUEVO);

  const buscando = busqueda.trim() !== "";
  const filtrados = (pedidos ?? []).filter((p) => (!modalidad || p.modalidad === modalidad) && coincide(p, busqueda));
  const visibles = buscando ? filtrados : filtrados.filter((p) => vistaDe(p) === vista);
  // Lo activo va del más antiguo al más nuevo; el servidor entrega lo contrario.
  if (!buscando && vista !== "terminados") visibles.reverse();

  const elegido = pedidos?.find((p) => p.id === elegidoId);
  // Sin nada más que atender, el último pedido atendido sigue a la vista.
  // El que ya se ve no cambia aunque llegue otro más antiguo: un clic podría cerrar el pedido equivocado.
  const mostrado = elegido ?? visibles.find((p) => p.id === vistoId) ?? visibles[0] ?? pedidos?.find((p) => p.id === atendidoId);
  const porAtender = (pedidos ?? []).filter((p) => p.id !== elegidoId && vistaDe(p) === "por_atender").length;

  const mostradoId = mostrado?.id ?? null;
  useEffect(() => setVistoId(mostradoId), [mostradoId]);

  function elegir(id: string | null) {
    toques.current++;
    setElegidoId(id);
  }

  function limpiarSeleccion() {
    elegir(null);
    setAtendidoId(null);
  }

  async function actuar(pedido: Pedido, accion: Accion) {
    // El pedido sigue a la vista un momento: si saltara de inmediato al siguiente, un doble clic lo aceptaría también.
    elegir(pedido.id);
    const toque = toques.current;
    if (!(await ejecutar(pedido, accion))) return;
    setAtendidoId(pedido.id);
    // Si entretanto se tocó otra cosa, como cancelar este mismo pedido, manda ese toque.
    setTimeout(() => toques.current === toque && setElegidoId(null), PAUSA_TRAS_ACCION_MS);
  }

  return (
    <Puesto
      titulo="caja"
      error={error}
      fallo={fallo}
      fijo
      enlace={<EnlacePuesto href={`/r/${slug}/despachos`} texto={t("despachos")} cantidad={(pedidos ?? []).filter(enReparto).length} />}
    >
      <div className={`flex-wrap items-center gap-2 ${elegido ? "hidden md:flex" : "flex"}`}>
        <div className="flex rounded-md border border-linea bg-white p-1" role="group" aria-label={t("caja")}>
          {VISTAS.map(({ id, titulo }) => {
            const cantidad = filtrados.filter((p) => vistaDe(p) === id).length;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={!buscando && vista === id}
                onClick={() => { setVista(id); setBusqueda(""); limpiarSeleccion(); }}
                className="min-h-9 cursor-pointer rounded px-2.5 font-semibold aria-pressed:bg-tinta aria-pressed:text-white"
              >
                {t(titulo)}{" "}
                <span className={`tabular-nums ${id === "por_atender" && cantidad ? "rounded bg-ambar px-1.5 text-tinta" : "font-normal opacity-70"}`}>{cantidad}</span>
              </button>
            );
          })}
        </div>
        <div className="flex rounded-md border border-linea bg-white p-1" role="group" aria-label={t("modalidad")}>
          {([null, "despacho", "retiro"] as const).map((m) => (
            <button
              key={m ?? "todos"}
              type="button"
              aria-pressed={modalidad === m}
              onClick={() => { setModalidad(m); limpiarSeleccion(); }}
              className="min-h-9 cursor-pointer rounded px-2.5 aria-pressed:bg-jade/15 aria-pressed:font-semibold"
            >
              {t(m === null ? "todos" : m === "retiro" ? "retiroCorto" : m)}
            </button>
          ))}
        </div>
        <div className="min-w-52 flex-1">
          <input type="search" aria-label={t("buscarPedido")} placeholder={t("buscarPedido")} value={busqueda} onChange={(e) => { setBusqueda(e.target.value); limpiarSeleccion(); }} />
        </div>
      </div>

      <div className="grid min-h-0 flex-1 gap-4 md:grid-cols-[minmax(0,3fr)_minmax(300px,2fr)]">
        <div className={`min-h-0 overflow-y-auto rounded-lg border border-linea bg-white ${elegido ? "hidden md:block" : ""}`}>
          {visibles.length ? (
            <ul className="divide-y divide-linea">
              {visibles.map((p) => (
                <Fila key={p.id} pedido={p} activo={p.id === mostrado?.id} alElegir={() => elegir(p.id)} />
              ))}
            </ul>
          ) : (
            <p className="p-4 text-gris">{!pedidos ? t("cargando") : t(buscando || modalidad ? "sinResultados" : VISTAS.find((v) => v.id === vista)!.vacio)}</p>
          )}
        </div>
        <div className={`min-h-0 overflow-y-auto ${elegido ? "" : "hidden md:block"}`}>
          {mostrado && (
            <Detalle key={mostrado.id} pedido={mostrado} ocupado={ocupado === mostrado.id} porAtender={porAtender} actuar={(a) => actuar(mostrado, a)} retener={() => elegir(mostrado.id)} volver={limpiarSeleccion} />
          )}
        </div>
      </div>
    </Puesto>
  );
}

function Fila({ pedido: p, activo, alElegir }: { pedido: Pedido; activo: boolean; alElegir: () => void }) {
  const { t, idioma } = useIdioma();
  const vista = vistaDe(p);
  const minutos = minutosDesde(p.historial.at(-1)!.fecha);
  // "Listo" no dice si ya viene alguien a buscarlo.
  const estado = p.estado === "listo" && p.modalidad === "despacho" && p.reparto ? REPARTO[idioma][p.reparto.estado] : ESTADOS[idioma][p.estado];
  const problema = sinReparto(p) || CON_PROBLEMA.includes(p.estado);
  return (
    <li>
      <button
        type="button"
        aria-pressed={activo}
        onClick={alElegir}
        className="grid w-full cursor-pointer grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-x-3 px-3 py-2 text-left hover:bg-niebla aria-pressed:bg-jade/10"
      >
        <span className="text-lg font-bold tabular-nums">{p.numero}</span>
        <span className="min-w-0">
          <span className="block truncate font-semibold">{p.comensal}</span>
          <span className="block truncate text-sm text-gris">
            <span className={problema ? "font-semibold text-teja" : ""}>{estado}</span>
            {" · "}{t(p.modalidad === "retiro" ? "retiroCorto" : "despacho")}
          </span>
        </span>
        <span className="text-right tabular-nums">
          <span className="block">{pesos(p.total)}</span>
          {vista !== "terminados" && (
            <span className={`text-sm ${vista === "por_atender" && minutos >= ESPERA_LARGA_MIN ? "font-semibold text-teja" : "text-gris"}`}>{minutos} min</span>
          )}
        </span>
      </button>
    </li>
  );
}

/** La confirmación aparece bajo el cursor: el segundo clic de un doble clic no cuenta como respuesta. */
const esClicNuevo = (e: MouseEvent) => e.detail < 2;

function Detalle({ pedido: p, ocupado, porAtender, actuar, retener, volver }: { pedido: Pedido; ocupado: boolean; porAtender: number; actuar: (accion: Accion) => void; retener: () => void; volver: () => void }) {
  const { t, idioma } = useIdioma();
  const [rechazando, setRechazando] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const pendiente = pendienteDe(p);
  const reembolso = montoReembolso(p);
  return (
    <article className="space-y-3 rounded-lg border border-linea bg-white p-4">
      <button type="button" onClick={volver} className="cursor-pointer text-jade underline md:hidden">
        {t("volverLista")}{porAtender > 0 && <span className="ml-2 inline-block rounded bg-ambar px-1.5 font-semibold text-tinta">{t("porAtender")} {porAtender}</span>}
      </button>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-2xl font-bold tabular-nums">{p.numero}</h2>
        <span className={`font-semibold ${CON_PROBLEMA.includes(p.estado) ? "text-teja" : "text-jade"}`}>{ESTADOS[idioma][p.estado]}</span>
      </div>

      {/* Las acciones van arriba para no tener que deslizar en pedidos largos. */}
      {p.estado === "pagado" && !rechazando && (
        <div className="grid grid-cols-2 gap-2">
          <Boton disabled={ocupado} onClick={() => actuar({ accion: "aceptar" })}>{t("aceptar")}</Boton>
          <Boton variante="peligro" disabled={ocupado} onClick={() => { retener(); setRechazando(true); }}>{t("rechazar")}</Boton>
        </div>
      )}
      {p.estado === "pagado" && rechazando && (
        <div className="grid gap-2">
          <p className="font-semibold">{t("motivo")}</p>
          {(Object.keys(MOTIVOS.es) as MotivoRechazo[]).map((motivo) => (
            <Boton key={motivo} variante="peligro" disabled={ocupado} onClick={(e) => esClicNuevo(e) && actuar({ accion: "rechazar", motivo })}>{MOTIVOS[idioma][motivo]}</Boton>
          ))}
          <Boton variante="suave" onClick={() => setRechazando(false)}>{t("cancelar")}</Boton>
        </div>
      )}
      {p.estado === "listo" && p.modalidad === "retiro" && (
        <Boton className="w-full" disabled={ocupado} onClick={() => actuar({ accion: "entregar_en_local" })}>{t("entregarEnLocal")}</Boton>
      )}
      {(sinReparto(p) || p.estado === "entrega_fallida") && !cancelando && (
        <div className="grid gap-2">
          <Aviso>{t(sinReparto(p) ? "llamarSinReparto" : "contactarUber")}</Aviso>
          {sinReparto(p) && <Boton disabled={ocupado} onClick={() => actuar({ accion: "reintentar_reparto" })}>{t("reintentarReparto")}</Boton>}
          <div className="grid grid-cols-2 gap-2">
            <Boton variante="suave" disabled={ocupado} onClick={() => actuar({ accion: sinReparto(p) ? "pasar_a_retiro" : "entregar_en_local" })}>
              {t(sinReparto(p) ? "pasarARetiro" : "entregarEnLocal")}
            </Boton>
            <Boton variante="peligro" disabled={ocupado} onClick={() => { retener(); setCancelando(true); }}>{t("cancelarPedido")}</Boton>
          </div>
        </div>
      )}
      {puedeCancelar(p) && cancelando && (
        <div className="grid gap-2">
          <p className="font-semibold">{t("confirmarCancelar")}</p>
          <Boton variante="peligro" disabled={ocupado} onClick={(e) => esClicNuevo(e) && actuar({ accion: "cancelar" })}>{t("confirmarSi")}</Boton>
          <Boton variante="suave" onClick={() => setCancelando(false)}>{t("cancelar")}</Boton>
        </div>
      )}
      {pendiente && (
        <div className="flex items-center justify-between gap-2">
          <p className="font-semibold text-teja">{t(TRAMITES[pendiente])}</p>
          <Boton variante="suave" disabled={ocupado} onClick={() => actuar({ accion: "completar_pendientes" })}>{t("reintentarTramite")}</Boton>
        </div>
      )}
      {p.motivoRechazo && <p>{MOTIVOS[idioma][p.motivoRechazo]}</p>}

      <p className="text-sm">
        <span className="font-semibold">{t(p.modalidad)}</span> · {p.comensal} · <a href={`tel:${p.telefono}`} className="underline">{p.telefono}</a>
        {p.direccion && <span className="block"><Direccion direccion={p.direccion} /></span>}
      </p>
      <Items pedido={p} conPrecio />
      {p.nota && <p className="rounded bg-ambar/15 px-2 py-1 text-sm">{p.nota}</p>}
      <div className="tabular-nums">
        {p.envio > 0 && <p className="flex justify-between"><span>{t("envio")}</span><span>{pesos(p.envio)}</span></p>}
        <p className="flex justify-between font-bold"><span>{t("total")}</span><span>{pesos(p.total)}</span></p>
      </div>
      <div className="text-sm text-gris">
        {p.reembolsoId && <p>{t("reembolso")} {pesos(reembolso)}</p>}
        {p.boletaFolio && <p>{t("boleta")} {p.boletaFolio}</p>}
        {p.notaCreditoFolio && <p>{t("notaCredito")} {p.notaCreditoFolio}</p>}
      </div>
      <Reparto pedido={p} />
      {(p.estado === "aceptado" || p.estado === "en_preparacion") && !cancelando && (
        <Boton variante="peligro" className="w-full" disabled={ocupado} onClick={() => { retener(); setCancelando(true); }}>{t("cancelarPedido")}</Boton>
      )}
    </article>
  );
}

function Reparto({ pedido }: { pedido: Pedido }) {
  const { t, idioma } = useIdioma();
  const { reparto, envio } = pedido;
  if (!reparto) return null;
  return (
    <div className="border-t border-linea pt-2 text-sm">
      <p className={reparto.estado === "error" || reparto.estado === "cancelado" ? "font-semibold text-teja" : ""}>
        {REPARTO[idioma][reparto.estado]}{reparto.repartidor && ` · ${reparto.repartidor}`}
      </p>
      {reparto.error && <p className="break-words text-gris">{reparto.error}</p>}
      {reparto.costo !== null && <p className="text-gris">{t("costoReparto")}: {pesos(reparto.costo)} · {t("cobrado")}: {pesos(envio)}</p>}
      {reparto.seguimientoUrl && pedido.modalidad === "despacho" && !sinReparto(pedido) && <a href={reparto.seguimientoUrl} target="_blank" rel="noreferrer" className="inline-block text-jade underline">{t("verEnUber")}</a>}
    </div>
  );
}
