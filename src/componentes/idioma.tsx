"use client";

import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import type { Idioma } from "@/lib/tipos";
import { TEXTOS, type Clave } from "./textos";

interface Valor {
  idioma: Idioma;
  t: (clave: Clave) => string;
  cambiar: (idioma: Idioma) => void;
}

const Contexto = createContext<Valor | null>(null);
const EVENTO = "cambio-idioma";

function suscribir(avisar: () => void) {
  window.addEventListener(EVENTO, avisar);
  return () => window.removeEventListener(EVENTO, avisar);
}

/** Cada pantalla recuerda su idioma: cocina puede quedar en chino y caja en español. */
export function ProveedorIdioma({ pantalla, children }: { pantalla: string; children: ReactNode }) {
  const llave = `idioma:${pantalla}`;
  const idioma = useSyncExternalStore<Idioma>(
    suscribir,
    () => (localStorage.getItem(llave) === "zh" ? "zh" : "es"),
    () => "es",
  );
  useEffect(() => {
    document.documentElement.lang = idioma === "zh" ? "zh-Hans" : "es";
  }, [idioma]);

  function cambiar(nuevo: Idioma) {
    localStorage.setItem(llave, nuevo);
    window.dispatchEvent(new Event(EVENTO));
  }

  return <Contexto value={{ idioma, cambiar, t: (clave) => TEXTOS[idioma][clave] }}>{children}</Contexto>;
}

export function useIdioma(): Valor {
  const valor = useContext(Contexto);
  if (!valor) throw new Error("useIdioma necesita ProveedorIdioma");
  return valor;
}

export function SelectorIdioma() {
  const { idioma, cambiar } = useIdioma();
  return (
    <div className="flex shrink-0 rounded-md border border-current/25 p-0.5 text-sm" role="group" aria-label="Idioma / 语言">
      {(["es", "zh"] as const).map((opcion) => (
        <button
          key={opcion}
          type="button"
          aria-pressed={idioma === opcion}
          onClick={() => cambiar(opcion)}
          className="cursor-pointer rounded px-2 py-1 aria-pressed:bg-ambar aria-pressed:font-semibold aria-pressed:text-tinta"
        >
          {opcion === "es" ? "ES" : "中文"}
        </button>
      ))}
    </div>
  );
}
