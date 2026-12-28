"use client";

import { useCallback, useEffect, useState } from "react";
import type { Pedido, Producto, ProveedorReparto, Restaurante } from "@/lib/tipos";
import type { Accion } from "@/lib/servicio";

export interface Tienda {
  restaurante: Restaurante;
  carta: Producto[];
  reparto: ProveedorReparto;
}

export class ErrorApi extends Error {}

export async function pedir<T>(ruta: string, cuerpo?: unknown): Promise<T> {
  const respuesta = await fetch(ruta, {
    cache: "no-store",
    ...(cuerpo !== undefined && {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
    }),
  });
  const datos = await respuesta.json().catch(() => ({ error: "interno" }));
  if (!respuesta.ok) throw new ErrorApi(datos.error);
  return datos;
}

export const codigoError = (error: unknown) => (error instanceof ErrorApi ? error.message : "interno");

/** Vuelve a pedir la ruta cada `cada` ms; sin intervalo, la pide una vez. */
export function useDatos<T>(ruta: string, cada?: number) {
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const refrescar = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let vigente = true;
    let espera: ReturnType<typeof setTimeout>;
    async function cargar() {
      try {
        const nuevos = await pedir<T>(ruta);
        if (!vigente) return;
        setDatos(nuevos);
        setError(null);
      } catch (e) {
        if (vigente) setError(codigoError(e));
      }
      if (vigente && cada) espera = setTimeout(cargar, cada);
    }
    cargar();
    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, [ruta, cada, version]);

  return { datos, error, refrescar };
}

export function usePedidos(slug: string) {
  const { datos, error, refrescar } = useDatos<Pedido[]>(`/api/r/${slug}/pedidos`, 1500);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);

  async function ejecutar(pedido: Pedido, accion: Accion) {
    setOcupado(pedido.id);
    setFallo(null);
    let resuelto = true;
    try {
      await pedir(`/api/r/${slug}/pedidos/${pedido.id}/acciones`, accion);
    } catch (e) {
      setFallo(codigoError(e));
      resuelto = false;
    } finally {
      setOcupado(null);
      refrescar();
    }
    return resuelto;
  }
  return { pedidos: datos, error, fallo, ocupado, ejecutar };
}
