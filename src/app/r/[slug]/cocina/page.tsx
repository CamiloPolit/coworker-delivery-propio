"use client";

import { use, useEffect, useRef, useState } from "react";
import { usePedidos } from "@/componentes/api";
import { TONOS_CANCELADO, useAvisoSonoro } from "@/componentes/aviso-sonoro";
import { ProveedorIdioma, useIdioma } from "@/componentes/idioma";
import type { Clave } from "@/componentes/textos";
import { Boton, minutosDesde, Puesto } from "@/componentes/ui";
import { canceladoEnCocina } from "@/lib/estados";
import type { Pedido } from "@/lib/tipos";

const COLUMNAS = [
  { estado: "aceptado", titulo: "nuevos", accion: "preparar", boton: "empezar" },
  { estado: "en_preparacion", titulo: "preparando", accion: "marcar_listo", boton: "marcarListo" },
] as const satisfies { estado: Pedido["estado"]; titulo: Clave; accion: string; boton: Clave }[];

const ESPERA_LARGA_MIN = 20;
const DOBLE_TOQUE_MS = 500;
const BUSQUEDA_MS = 10_000;
// Pasado este rato nadie sigue cocinando el plato: un equipo que recién se enciende no necesita el aviso.
const CANCELADO_VIGENTE_MIN = 60;
const LLAVE_VISTOS = "cocina:cancelados-vistos";
const MAXIMO_VISTOS = 50;

const avisaCancelado = (p: Pedido) => canceladoEnCocina(p) !== null;
const leerVistos = (): string[] => (typeof window === "undefined" ? [] : JSON.parse(localStorage.getItem(LLAVE_VISTOS) ?? "[]"));

export default function Pagina({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  return (
    <ProveedorIdioma pantalla="cocina">
      <Cocina slug={slug} />
    </ProveedorIdioma>
  );
}

function Cocina({ slug }: { slug: string }) {
  const { t, idioma } = useIdioma();
  const { pedidos, error, fallo, ocupado, ejecutar } = usePedidos(slug);
  const [busqueda, setBusqueda] = useState("");
  const [vistos, setVistos] = useState(leerVistos);
  useAvisoSonoro(pedidos, avisaCancelado, TONOS_CANCELADO);
  const ultimoToque = useRef({ pedidoId: "", hora: 0 });

  // Una búsqueda olvidada escondería los pedidos que van llegando.
  useEffect(() => {
    if (!busqueda) return;
    const espera = setTimeout(() => setBusqueda(""), BUSQUEDA_MS);
    return () => clearTimeout(espera);
  }, [busqueda]);

  // El servidor entrega primero los nuevos; en cocina manda el que lleva más tiempo.
  const enOrden = (pedidos ?? []).filter((p) => String(p.numero).includes(busqueda)).toReversed();
  const listos = enOrden.filter((p) => p.estado === "listo");

  /** Un cancelado conserva su columna hasta que cocina confirma que lo vio. */
  function columnaDe(p: Pedido) {
    const previo = canceladoEnCocina(p);
    if (!previo) return p.estado;
    return vistos.includes(p.id) || minutosDesde(p.historial.at(-1)!.fecha) >= CANCELADO_VIGENTE_MIN ? null : previo;
  }

  function tocar(pedido: Pedido, accion: "preparar" | "marcar_listo") {
    // Al salir una tarjeta, la siguiente ocupa su lugar: un doble toque marcaría también ese pedido.
    const { pedidoId, hora } = ultimoToque.current;
    if (pedidoId !== pedido.id && Date.now() - hora < DOBLE_TOQUE_MS) return;
    ultimoToque.current = { pedidoId: pedido.id, hora: Date.now() };
    if (pedido.estado !== "cancelado") {
      ejecutar(pedido, { accion });
      return;
    }
    const nuevos = [...vistos, pedido.id].slice(-MAXIMO_VISTOS);
    setVistos(nuevos);
    localStorage.setItem(LLAVE_VISTOS, JSON.stringify(nuevos));
  }

  return (
    <Puesto titulo="cocina" error={error} fallo={fallo} fijo>
      <input
        type="search"
        inputMode="numeric"
        className="shrink-0"
        aria-label={t("buscarNumero")}
        placeholder={t("buscarNumero")}
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value.replace(/\D/g, ""))}
      />

      <div className="grid flex-1 gap-4 min-[480px]:min-h-0 min-[480px]:grid-cols-2">
        {COLUMNAS.map(({ estado, titulo, accion, boton }) => {
          const lista = enOrden.filter((p) => columnaDe(p) === estado);
          return (
            <section key={estado} className="flex min-w-0 flex-col min-[480px]:min-h-0">
              <h2 className="mb-2 font-semibold">{t(titulo)} <span className="font-normal text-gris tabular-nums">{lista.length}</span></h2>
              {lista.length ? (
                <ul className="grid flex-1 grid-cols-[repeat(auto-fill,minmax(min(100%,13rem),1fr))] content-start items-start gap-2 overflow-y-auto min-[480px]:min-h-0">
                  {lista.map((p) => (
                    <Comanda key={p.id} pedido={p} boton={t(p.estado === "cancelado" ? "entendido" : boton)} ocupado={ocupado === p.id} alTocar={() => tocar(p, accion)} />
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-gris">{t(busqueda ? "sinResultados" : "nada")}</p>
              )}
            </section>
          );
        })}
      </div>

      {listos.length > 0 && (
        <section className="flex shrink-0 items-center gap-3 overflow-x-auto border-t border-linea pt-3">
          <h2 className="shrink-0 font-semibold">{t("esperandoSalir")}</h2>
          <ul className="flex gap-3">
            {listos.map((p) => (
              <li key={p.id} className="shrink-0"><strong className="tabular-nums">{p.numero}</strong> <span className="text-sm text-gris">{t(p.modalidad === "retiro" ? "retiroCorto" : "despacho")}</span></li>
            ))}
          </ul>
        </section>
      )}
    </Puesto>
  );
}

function Comanda({ pedido: p, boton, ocupado, alTocar }: { pedido: Pedido; boton: string; ocupado: boolean; alTocar: () => void }) {
  const { t, idioma } = useIdioma();
  // Cuenta desde que caja aceptó, no desde el último cambio: es lo que lleva esperando el comensal en cocina.
  const minutos = minutosDesde(p.historial.find((h) => h.estado === "aceptado")!.fecha);
  const cancelado = p.estado === "cancelado";
  return (
    <li className={`flex flex-col gap-2 rounded-lg border p-3 ${cancelado ? "border-teja bg-teja/10" : "border-linea bg-white"}`}>
      {cancelado && <p role="alert" className="text-lg font-bold text-teja">{t("noPreparar")}</p>}
      <div className="flex items-baseline gap-2">
        <span className="text-xl font-bold tabular-nums">{p.numero}</span>
        <span className="flex-1 text-sm">{t(p.modalidad === "retiro" ? "retiroCorto" : "despacho")}</span>
        <span className={`text-sm tabular-nums ${minutos >= ESPERA_LARGA_MIN ? "font-bold text-teja" : "text-gris"}`}>{minutos} min</span>
      </div>
      {/* Antes de los platos: aquí llegan las alergias. */}
      {p.nota && <p className="rounded bg-ambar/15 px-2 py-1">{p.nota}</p>}
      <ul className={`text-lg leading-snug ${cancelado ? "line-through opacity-60" : ""}`}>
        {p.items.map((i) => (
          <li key={i.productoId} className="flex gap-2">
            <span className="w-7 shrink-0 font-bold tabular-nums">{i.cantidad}</span>
            <span className="min-w-0">{idioma === "zh" ? i.nombreZh : i.nombre}</span>
          </li>
        ))}
      </ul>
      <Boton variante={cancelado ? "peligro" : "principal"} className="w-full" disabled={ocupado} onClick={alTocar} aria-label={`${boton} ${p.numero}`}>{boton}</Boton>
    </li>
  );
}
