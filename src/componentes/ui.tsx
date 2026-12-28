"use client";

import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { Idioma, Pedido } from "@/lib/tipos";
import { SelectorIdioma, useIdioma } from "./idioma";
import { textoError, type Clave } from "./textos";

export const minutosDesde = (fecha: string) => Math.max(0, Math.floor((Date.now() - Date.parse(fecha)) / 60_000));

export const hora = (fecha: string) =>
  new Date(fecha).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hour12: false });

export const dia = (fecha: string, idioma: Idioma) =>
  new Date(fecha).toLocaleDateString(idioma === "zh" ? "zh-CN" : "es-CL", { day: "numeric", month: "short" });

export const pesos = (monto: number) => `$${monto.toLocaleString("es-CL")}`;

const VARIANTES = {
  principal: "bg-jade text-white hover:bg-jade-oscuro",
  suave: "border border-linea bg-white hover:border-tinta",
  peligro: "border border-teja/40 bg-white text-teja hover:border-teja",
};

export function Boton({
  variante = "principal",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: keyof typeof VARIANTES }) {
  return (
    <button
      type="button"
      className={`min-h-11 cursor-pointer rounded-md px-4 py-2 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${VARIANTES[variante]} ${className}`}
      {...props}
    />
  );
}

export function Aviso({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-md bg-teja/10 px-3 py-2 text-sm text-teja">
      {children}
    </p>
  );
}

export function Puesto({ titulo, error, fallo, fijo, enlace, children }: {
  titulo: Clave;
  error: string | null;
  fallo: string | null;
  /** Ocupa justo la pantalla: se desliza cada panel y no la página. */
  fijo?: boolean;
  enlace?: ReactNode;
  children: ReactNode;
}) {
  const { t, idioma } = useIdioma();
  return (
    <div className={fijo ? "flex h-dvh flex-col" : "min-h-dvh"}>
      <header className="flex items-center justify-between gap-3 bg-tinta px-4 py-3 text-white">
        <h1 className="text-xl font-bold">{t(titulo)}</h1>
        <div className="flex items-center gap-3">
          {enlace}
          <SelectorIdioma />
        </div>
      </header>
      <main className={fijo ? "flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4" : "space-y-4 p-4"}>
        {error && <Aviso>{error === "no_encontrado" ? textoError(idioma, error) : t("sinConexion")}</Aviso>}
        {fallo && <Aviso>{textoError(idioma, fallo)}</Aviso>}
        {children}
      </main>
    </div>
  );
}

/** Lleva de un puesto a otro. Con `alerta`, la cantidad espera una acción de quien mira. */
export function EnlacePuesto({ href, texto, cantidad, alerta }: { href: string; texto: string; cantidad: number; alerta?: boolean }) {
  return (
    <Link href={href} className="flex min-h-9 items-center gap-2 rounded-md border border-white/40 px-3 text-sm font-semibold hover:border-white">
      {texto}
      {cantidad > 0 && <span className={`rounded px-1.5 tabular-nums ${alerta ? "bg-ambar text-tinta" : "bg-white/20"}`}>{cantidad}</span>}
    </Link>
  );
}

export function Columna({ titulo, cantidad, vacio, children }: { titulo: string; cantidad: number; vacio?: string; children: ReactNode }) {
  const { t } = useIdioma();
  return (
    <section className="min-w-0">
      <h2 className="mb-2 flex items-baseline gap-2 font-semibold">
        {titulo} <span className="text-sm font-normal text-gris tabular-nums">{cantidad}</span>
      </h2>
      {cantidad ? <ul className="space-y-3">{children}</ul> : <p className="text-sm text-gris">{vacio ?? t("nada")}</p>}
    </section>
  );
}

/** Toda la tarjeta abre el detalle; los botones de `children` deben ir con `relative` para quedar encima. */
export function Tarjeta({ pedido, urgente, alAbrir, children }: { pedido: Pedido; urgente?: boolean; alAbrir: () => void; children: ReactNode }) {
  const { t } = useIdioma();
  return (
    <li className={`relative space-y-3 rounded-lg border bg-white p-4 ${urgente ? "border-ambar" : "border-linea"}`}>
      <div className="flex items-baseline justify-between gap-2">
        <button type="button" onClick={alAbrir} aria-label={`${t("verDetalle")} ${pedido.numero}`} className="cursor-pointer text-2xl font-bold tabular-nums after:absolute after:inset-0">
          {pedido.numero}
        </button>
        <span className="text-sm font-semibold">{t(pedido.modalidad)}</span>
      </div>
      {children}
    </li>
  );
}

export function Items({ pedido, conPrecio }: { pedido: Pedido; conPrecio?: boolean }) {
  const { idioma } = useIdioma();
  return (
    <ul className="space-y-1">
      {pedido.items.map((i) => (
        <li key={i.productoId} className="flex gap-2">
          <span className="w-6 shrink-0 font-bold tabular-nums">{i.cantidad}</span>
          <span className="min-w-0 flex-1">{idioma === "zh" ? i.nombreZh : i.nombre}</span>
          {conPrecio && <span className="tabular-nums">{pesos(i.precio * i.cantidad)}</span>}
        </li>
      ))}
    </ul>
  );
}

export function Direccion({ direccion }: { direccion: NonNullable<Pedido["direccion"]> }) {
  return <>{[direccion.calle, direccion.detalle, direccion.comuna].filter(Boolean).join(", ")}</>;
}
