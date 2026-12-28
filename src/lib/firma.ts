import { createHmac, timingSafeEqual } from "node:crypto";

// Clave compartida con la pasarela simulada; una real vendría de la configuración.
const CLAVE = "clave-de-prueba-tuu";

export function firmar(cuerpo: string): string {
  return createHmac("sha256", CLAVE).update(cuerpo).digest("hex");
}

export function firmaValida(cuerpo: string, firma: string): boolean {
  const esperada = Buffer.from(firmar(cuerpo));
  const recibida = Buffer.from(firma);
  return esperada.length === recibida.length && timingSafeEqual(esperada, recibida);
}
