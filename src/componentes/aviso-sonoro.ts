"use client";

import { useEffect, useRef } from "react";
import type { Pedido } from "@/lib/tipos";

export const TONOS_NUEVO = [880, 1175];
export const TONOS_CANCELADO = [440, 330, 440, 330];

/** Suena cuando un pedido empieza a cumplir `avisa`. El navegador lo permite solo después del primer clic en la página. */
export function useAvisoSonoro(pedidos: Pedido[] | null, avisa: (p: Pedido) => boolean, tonos: number[]) {
  const conocidos = useRef<Set<string> | null>(null);
  const audio = useRef<AudioContext | null>(null);
  useEffect(() => {
    if (!pedidos) return;
    const nuevos = pedidos.filter(avisa).map((p) => p.id);
    const suena = conocidos.current !== null && nuevos.some((id) => !conocidos.current!.has(id));
    conocidos.current = new Set(nuevos);
    if (!suena || !navigator.userActivation?.hasBeenActive) return;
    const contexto = (audio.current ??= new AudioContext());
    tonos.forEach((tono, i) => {
      const inicio = contexto.currentTime + i * 0.18;
      const oscilador = contexto.createOscillator();
      const volumen = contexto.createGain();
      oscilador.frequency.value = tono;
      volumen.gain.setValueAtTime(0.2, inicio);
      volumen.gain.exponentialRampToValueAtTime(0.001, inicio + 0.35);
      oscilador.connect(volumen).connect(contexto.destination);
      oscilador.start(inicio);
      oscilador.stop(inicio + 0.35);
    });
  }, [pedidos, avisa, tonos]);
}
