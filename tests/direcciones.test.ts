import { expect, it } from "vitest";
import { filtrarLugares } from "@/lib/direcciones";

const casa = (street: string, housenumber: string, district?: string, city = "Santiago") => ({ type: "house", street, housenumber, district, city });
const calle = (name: string, district?: string, city = "Santiago") => ({ type: "street", name, district, city });

it("usa la comuna real aunque OSM diga Santiago, y quita repetidas", () => {
  const lugares = [casa("Avenida Irarrázaval", "2401", "Ñuñoa"), casa("Avenida Irarrázaval", "2401", "Ñuñoa", "Ñuñoa")];
  const esperado = [{ calle: "Avenida Irarrázaval 2401", comuna: "Ñuñoa", numero: "confirmado" }];
  expect(filtrarLugares("irarrazaval 2401", lugares)).toEqual(esperado);
  expect(filtrarLugares("Irarrázaval 2401, Ñuñoa", lugares)).toEqual(esperado);
});

it("no hace pasar por Santiago una comuna sin despacho", () => {
  expect(filtrarLugares("Diego Rojas 850", [casa("Diego Rojas", "850", "Peñalolén")])).toEqual([]);
  expect(filtrarLugares("Los Aromos 10", [casa("Los Aromos", "10", undefined, "Viña del Mar")])).toEqual([]);
});

it("exige el nombre completo de la calle", () => {
  const lugares = [casa("Avenida Manuel Montt", "2000", "Providencia", "Providencia"), casa("Diego Rojas", "850", "Ñuñoa")];
  expect(filtrarLugares("Avenida Providencia 2000", lugares)).toEqual([]);
  expect(filtrarLugares("San Diego 850", lugares)).toEqual([]);
});

it("si el mapa no tiene el número, ofrece la calle con el número escrito", () => {
  const lugares = [calle("Moneda"), casa("Moneda", "1500")];
  expect(filtrarLugares("moneda 15", lugares)).toEqual([{ calle: "Moneda 15", comuna: "Santiago", numero: "sin_confirmar" }]);
  expect(filtrarLugares("moneda 1500", lugares)).toEqual([{ calle: "Moneda 1500", comuna: "Santiago", numero: "confirmado" }]);
  expect(filtrarLugares("moneda", lugares)).toEqual([{ calle: "Moneda", comuna: "Santiago", numero: "falta" }]);
});

it("distingue el número de casa de una calle que parte con número", () => {
  expect(filtrarLugares("10 de Julio", [calle("10 de Julio Huamachuco")])).toMatchObject([{ numero: "falta" }]);
  expect(filtrarLugares("10 de Julio 1200", [casa("10 de Julio Huamachuco", "1200")])).toMatchObject([{ numero: "confirmado" }]);
});
