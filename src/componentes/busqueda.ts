import type { Pedido } from "@/lib/tipos";

const normalizar = (texto: string) => texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Busca por número de pedido, comensal, celular o dirección, sin distinguir tildes. */
export function coincide(p: Pedido, busqueda: string): boolean {
  const texto = normalizar(busqueda.trim());
  if (!texto) return true;
  const direccion = p.direccion ? `${p.direccion.calle} ${p.direccion.detalle ?? ""} ${p.direccion.comuna}` : "";
  if (normalizar(`${p.comensal} ${direccion}`).includes(texto)) return true;
  // Con letras de por medio no es un número de pedido ni un celular.
  if (/[^\d\s+-]/.test(texto)) return false;
  const digitos = texto.replace(/\D/g, "");
  return digitos !== "" && (String(p.numero).startsWith(digitos) || p.telefono.includes(digitos));
}
