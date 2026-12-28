import { afterEach, expect, it, vi } from "vitest";
import { credencialesUber, UberDirect } from "@/lib/proveedores/uber-direct";
import { firmar, firmaValida } from "@/lib/firma";

const ORIGEN = { nombre: "Local", telefono: "+56912345678", direccion: { calle: "Av. Providencia 1234", comuna: "Providencia" } };
const DESTINO = { calle: "Av. Irarrázaval 2401", detalle: "Depto 502", comuna: "Ñuñoa" };

function conRespuestas(...respuestas: [number, unknown][]) {
  const fetch = vi.fn<typeof globalThis.fetch>();
  for (const [status, cuerpo] of [[200, { access_token: "t", expires_in: 2_592_000 }] as [number, unknown], ...respuestas])
    fetch.mockResolvedValueOnce(Response.json(cuerpo, { status }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

const uber = () => new UberDirect({ customerId: "cus", clientId: "id", clientSecret: "secreto", unidadesPorPeso: 100 });
afterEach(() => vi.unstubAllGlobals());

it("cotiza en pesos y reutiliza el token", async () => {
  const cotizacion = { id: "dqt_1", fee: 329_000, currency: "clp", expires: "2030-01-01T00:00:00Z" };
  const fetch = conRespuestas([200, cotizacion], [200, cotizacion]);
  const cliente = uber();
  expect(await cliente.cotizar(ORIGEN, DESTINO)).toMatchObject({ id: "dqt_1", proveedor: "uber", monto: 3290 });
  await cliente.cotizar(ORIGEN, DESTINO);
  expect(fetch).toHaveBeenCalledTimes(3);
  const cuerpo = JSON.parse(fetch.mock.calls[1][1]!.body as string);
  expect(JSON.parse(cuerpo.dropoff_address)).toMatchObject({ street_address: [DESTINO.calle, DESTINO.detalle], country: "CL" });
});

it("no suma tarifas en otra moneda", async () => {
  conRespuestas([200, { id: "dqt_1", fee: 558, currency: "usd", expires: "2030-01-01T00:00:00Z" }]);
  await expect(uber().cotizar(ORIGEN, DESTINO)).rejects.toThrow("se esperaba CLP");
});

it("solicita con Robo Courier y traduce el estado", async () => {
  const fetch = conRespuestas(
    [200, { id: "del_1", status: "pending", tracking_url: "https://uber.test/1" }],
    [200, { id: "del_1", status: "dropoff", courier: { name: "Robo" } }],
  );
  const cliente = uber();
  const creado = await cliente.solicitar({
    cotizacionId: "dqt_1", claveIdempotencia: "k", referencia: "101", origen: ORIGEN,
    destino: { ...ORIGEN, direccion: DESTINO }, items: [], valor: 10_000,
  });
  expect(creado).toMatchObject({ estado: "buscando", seguimientoUrl: "https://uber.test/1" });
  expect(JSON.parse(fetch.mock.calls[1][1]!.body as string)).toMatchObject({
    quote_id: "dqt_1", idempotency_key: "k", manifest_total_value: 1_000_000,
    test_specifications: { robo_courier_specification: { mode: "auto" } },
  });
  expect(await cliente.consultar("del_1")).toMatchObject({ estado: "retirado", repartidor: "Robo" });
});

it("informa el error de Uber", async () => {
  conRespuestas([400, { code: "address_undeliverable", message: "Fuera de cobertura" }]);
  await expect(uber().cotizar(ORIGEN, DESTINO)).rejects.toThrow("Uber Direct 400: address_undeliverable · Fuera de cobertura");
});

it("distingue la falta de repartidores de una dirección inválida", async () => {
  conRespuestas([400, { code: "address_undeliverable_limited_couriers", message: "busy" }]);
  await expect(uber().cotizar(ORIGEN, DESTINO)).rejects.toMatchObject({ codigo: "sin_repartidores" });
});

it("sin credenciales completas no se activa", () => {
  expect(credencialesUber({ UBER_DIRECT_CLIENT_ID: "x" })).toBeNull();
});

it("la firma del aviso de pago depende del cuerpo", () => {
  const firma = firmar('{"monto":100}');
  expect(firmaValida('{"monto":100}', firma)).toBe(true);
  expect(firmaValida('{"monto":1}', firma)).toBe(false);
  expect(firmaValida('{"monto":100}', "")).toBe(false);
});
