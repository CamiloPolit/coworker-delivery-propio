"use client";

import { useRouter } from "next/navigation";
import { use, useState, type FormEvent, type ReactNode } from "react";
import { codigoError, pedir, useDatos, type Tienda } from "@/componentes/api";
import { BuscadorDireccion } from "@/componentes/buscador-direccion";
import { ProveedorIdioma, SelectorIdioma, useIdioma } from "@/componentes/idioma";
import { textoError } from "@/componentes/textos";
import { Aviso, Boton, pesos } from "@/componentes/ui";
import type { Cotizacion, Modalidad, Pedido, Producto } from "@/lib/tipos";

export default function Pagina({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  return (
    <ProveedorIdioma pantalla="comensal">
      <Comensal slug={slug} />
    </ProveedorIdioma>
  );
}

function Comensal({ slug }: { slug: string }) {
  const { t, idioma } = useIdioma();
  const { datos: tienda, error } = useDatos<Tienda>(`/api/r/${slug}`);
  const [carrito, setCarrito] = useState<Record<number, number>>({});
  const [pagando, setPagando] = useState(false);

  if (error) return <div className="p-4"><Aviso>{textoError(idioma, error)}</Aviso></div>;
  if (!tienda) return <p className="p-4 text-gris">{t("cargando")}</p>;

  const { restaurante, carta } = tienda;
  const elegidos = carta.filter((p) => carrito[p.id]);
  const subtotal = elegidos.reduce((suma, p) => suma + p.precio * carrito[p.id], 0);

  function cambiar(id: number, delta: number) {
    const nuevo = { ...carrito, [id]: Math.min(50, Math.max(0, (carrito[id] ?? 0) + delta)) };
    setCarrito(nuevo);
    if (!Object.values(nuevo).some(Boolean)) setPagando(false);
  }

  return (
    <div className="mx-auto min-h-dvh max-w-2xl bg-white pb-28">
      <header className="flex items-start justify-between gap-3 bg-jade p-4 text-white">
        <div>
          <h1 className="text-3xl font-bold">
            {idioma === "zh" ? restaurante.nombreZh : restaurante.nombre}{" "}
            <span className="text-xl font-normal whitespace-nowrap" lang={idioma === "zh" ? "es" : "zh-Hans"}>
              {idioma === "zh" ? restaurante.nombre : restaurante.nombreZh}
            </span>
          </h1>
          <p className="text-sm text-white/85">{t("pideDirecto")}</p>
        </div>
        <SelectorIdioma />
      </header>

      {pagando && elegidos.length > 0 ? (
        <Checkout tienda={tienda} elegidos={elegidos} carrito={carrito} subtotal={subtotal} cambiar={cambiar} volver={() => setPagando(false)} />
      ) : (
        <main className="p-4">
          {[...new Set(carta.map((p) => p.categoria))].map((categoria) => {
            const productos = carta.filter((p) => p.categoria === categoria);
            return (
              <section key={categoria} className="mb-8">
                <h2 className="text-lg font-bold">{idioma === "zh" ? productos[0].categoriaZh : categoria}</h2>
                <ul className="divide-y divide-linea">
                  {productos.map((p) => (
                    <li key={p.id} className="flex items-center gap-3 py-4">
                      <div className="min-w-0 flex-1">
                        <h3 className="font-semibold">
                          {idioma === "zh" ? p.nombreZh : p.nombre}{" "}
                          <span className="font-normal text-jade" lang={idioma === "zh" ? "es" : "zh-Hans"}>
                            {idioma === "zh" ? p.nombre : p.nombreZh}
                          </span>
                        </h3>
                        <p className="text-sm text-gris">{idioma === "zh" ? p.descripcionZh : p.descripcion}</p>
                        <p className="mt-1 font-semibold tabular-nums">{pesos(p.precio)}</p>
                      </div>
                      <Cantidad producto={p} cantidad={carrito[p.id] ?? 0} cambiar={cambiar} />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </main>
      )}

      {!pagando && elegidos.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 mx-auto max-w-2xl border-t border-linea bg-white p-4">
          <Boton className="flex w-full justify-between" onClick={() => { setPagando(true); window.scrollTo(0, 0); }}>
            <span>{t("verPedido")}</span>
            <span className="tabular-nums">{pesos(subtotal)}</span>
          </Boton>
        </div>
      )}
    </div>
  );
}

function Cantidad({ producto, cantidad, cambiar }: { producto: Producto; cantidad: number; cambiar: (id: number, delta: number) => void }) {
  const { t, idioma } = useIdioma();
  const nombre = idioma === "zh" ? producto.nombreZh : producto.nombre;
  if (!cantidad)
    return (
      <Boton variante="suave" aria-label={`${t("agregar")} ${nombre}`} onClick={() => cambiar(producto.id, 1)}>
        {t("agregar")}
      </Boton>
    );
  return (
    <div className="flex items-center gap-1">
      <Boton variante="suave" className="px-0! w-11" aria-label={`${t("quitarUno")}: ${nombre}`} onClick={() => cambiar(producto.id, -1)}>−</Boton>
      <span className="w-6 text-center font-bold tabular-nums" aria-live="polite">{cantidad}</span>
      <Boton variante="suave" className="px-0! w-11" aria-label={`${t("agregarUno")}: ${nombre}`} onClick={() => cambiar(producto.id, 1)}>+</Boton>
    </div>
  );
}

function Checkout({ tienda, elegidos, carrito, subtotal, cambiar, volver }: {
  tienda: Tienda;
  elegidos: Producto[];
  carrito: Record<number, number>;
  subtotal: number;
  cambiar: (id: number, delta: number) => void;
  volver: () => void;
}) {
  const { t, idioma } = useIdioma();
  const router = useRouter();
  const { slug, direccion: local } = tienda.restaurante;
  const [modalidad, setModalidad] = useState<Modalidad>("despacho");
  const [datos, setDatos] = useState({ comensal: "", telefono: "", nota: "" });
  const [direccion, setDireccion] = useState({ calle: "", detalle: "", comuna: "" });
  const [cotizacion, setCotizacion] = useState<Cotizacion | null>(null);
  const [ocupado, setOcupado] = useState<"cotizar" | "pagar" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const despacho = modalidad === "despacho";
  const envio = despacho ? cotizacion?.monto : 0;

  function mover(cambio: Partial<typeof direccion>) {
    setDireccion((d) => ({ ...d, ...cambio }));
    setCotizacion(null);
    setError(null);
  }

  async function cotizar() {
    setOcupado("cotizar");
    setError(null);
    try {
      setCotizacion(await pedir<Cotizacion>(`/api/r/${slug}/cotizaciones`, direccion));
    } catch (e) {
      setError(codigoError(e));
    }
    setOcupado(null);
  }

  async function pagar(evento: FormEvent) {
    evento.preventDefault();
    if (despacho && !direccion.comuna) return setError("elige_direccion");
    if (despacho && !cotizacion) return cotizar();
    setOcupado("pagar");
    setError(null);
    try {
      const pedido = await pedir<Pedido>(`/api/r/${slug}/pedidos`, {
        ...datos,
        modalidad,
        items: elegidos.map((p) => ({ productoId: p.id, cantidad: carrito[p.id] })),
        ...(despacho && { direccion, cotizacionId: cotizacion!.id }),
      });
      router.push(`/r/${slug}/pagar/${pedido.id}`);
    } catch (e) {
      const codigo = codigoError(e);
      if (codigo === "cotizacion_vencida") setCotizacion(null);
      setError(codigo);
      setOcupado(null);
    }
  }

  return (
    <form onSubmit={pagar} className="space-y-6 p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{t("tuPedido")}</h2>
        <button type="button" onClick={volver} className="cursor-pointer text-jade underline">{t("volverCarta")}</button>
      </div>
      <ul className="divide-y divide-linea border-y border-linea">
        {elegidos.map((p) => (
          <li key={p.id} className="flex items-center gap-3 py-2">
            <span className="min-w-0 flex-1">{idioma === "zh" ? p.nombreZh : p.nombre}</span>
            <Cantidad producto={p} cantidad={carrito[p.id]} cambiar={cambiar} />
          </li>
        ))}
      </ul>

      <fieldset className="grid grid-cols-2 gap-2" disabled={ocupado !== null}>
        {(["despacho", "retiro"] as const).map((m) => (
          <label key={m} className="cursor-pointer rounded-md border border-linea p-3 text-center font-semibold has-checked:border-jade has-checked:bg-jade/10 has-focus-visible:outline-3 has-focus-visible:outline-ambar">
            <input type="radio" name="modalidad" className="sr-only" checked={modalidad === m} onChange={() => { setModalidad(m); setError(null); }} />
            {t(m)}
          </label>
        ))}
      </fieldset>

      {/* Bloqueado mientras se cotiza: la tarifa corresponde a la dirección enviada. */}
      <fieldset className="space-y-3" disabled={ocupado !== null}>
        <Campo etiqueta={t("nombre")}>
          <input required maxLength={80} autoComplete="name" value={datos.comensal} onChange={(e) => setDatos({ ...datos, comensal: e.target.value })} />
        </Campo>
        <Campo etiqueta={t("telefono")}>
          <input required type="tel" autoComplete="tel" placeholder="9 1234 5678" value={datos.telefono} onChange={(e) => setDatos({ ...datos, telefono: e.target.value })} />
        </Campo>
        {despacho ? (
          <>
            <BuscadorDireccion ubicacion={direccion} alCambiar={mover} />
            <Campo etiqueta={t("detalle")}>
              <input maxLength={60} autoComplete="address-line2" value={direccion.detalle} onChange={(e) => mover({ detalle: e.target.value })} />
            </Campo>
          </>
        ) : (
          <p>{t("retiraEn")} <strong>{local.calle}, {local.comuna}</strong></p>
        )}
        <Campo etiqueta={t("nota")}>
          <input maxLength={200} value={datos.nota} onChange={(e) => setDatos({ ...datos, nota: e.target.value })} />
        </Campo>
      </fieldset>

      <dl className="grid grid-cols-[1fr_auto] gap-y-1 tabular-nums">
        <dt>{t("subtotal")}</dt>
        <dd className="text-right">{pesos(subtotal)}</dd>
        {despacho && (
          <>
            <dt>
              {t("envio")}
              {cotizacion && <span className="block text-sm text-gris">{t(cotizacion.proveedor === "uber" ? "envioPor" : "envioSimulado")}</span>}
            </dt>
            <dd className="text-right">{cotizacion ? pesos(cotizacion.monto) : t("porCalcular")}</dd>
          </>
        )}
        <dt className="text-lg font-bold">{t("total")}</dt>
        <dd className="text-right text-lg font-bold">{envio === undefined ? "—" : pesos(subtotal + envio)}</dd>
      </dl>

      {error && <Aviso>{textoError(idioma, error)}</Aviso>}
      <Boton type="submit" className="w-full" disabled={ocupado !== null}>
        {ocupado === "cotizar" ? t("cotizando") : t(despacho && !cotizacion ? "cotizar" : "irAPagar")}
      </Boton>
    </form>
  );
}

function Campo({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold">{etiqueta}</span>
      {children}
    </label>
  );
}
