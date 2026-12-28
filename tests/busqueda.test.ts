import { expect, it } from "vitest";
import { coincide } from "@/componentes/busqueda";
import type { Pedido } from "@/lib/tipos";

const pedido = {
  numero: 125, comensal: "José Muñoz", telefono: "+56987654321",
  direccion: { calle: "Avenida Irarrázaval 2401", comuna: "Ñuñoa" },
} as Pedido;

it("encuentra por número, nombre, celular y dirección", () => {
  for (const texto of ["125", "12", "munoz", "9 8765", "irarrazaval 2401", "ñuñoa", "  "]) expect(coincide(pedido, texto), texto).toBe(true);
});

it("no confunde dígitos dentro de un texto con el número de pedido", () => {
  for (const texto of ["pedro", "depto 12", "999", "+"]) expect(coincide(pedido, texto), texto).toBe(false);
});
