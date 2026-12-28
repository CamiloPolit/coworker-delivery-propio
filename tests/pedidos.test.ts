import { beforeEach, describe, expect, it, vi } from "vitest";
import { abrirDb } from "@/lib/db";
import { canceladoEnCocina, esperaCaja, pendienteDe } from "@/lib/estados";
import { boletasSimuladas, pagosSimulados, repartoSimulado, TARIFA_SIMULADA } from "@/lib/proveedores/simulados";
import type { EstadoExterno, Reparto } from "@/lib/proveedores/tipos";
import { ServicioPedidos, type NuevoPedido } from "@/lib/servicio";
import type { EstadoReparto, Pedido } from "@/lib/tipos";

const LOCAL = "wantan-supremo";
const DIRECCION = { calle: "Av. Irarrázaval 2401", detalle: "Depto 502", comuna: "Ñuñoa" };
// Dos wantán (4.900) y un pollo kung pao (9.900).
const ITEMS = [{ productoId: 1, cantidad: 2 }, { productoId: 4, cantidad: 1 }];
const SUBTOTAL = 19_700;

let db: ReturnType<typeof abrirDb>;
let s: ServicioPedidos;
const reembolsar = vi.fn(pagosSimulados.reembolsar);
const emitir = vi.fn(boletasSimuladas.emitir);

function crearServicio(reparto: Reparto = repartoSimulado) {
  return new ServicioPedidos({ db, pagos: { reembolsar }, boletas: { ...boletasSimuladas, emitir }, reparto });
}

beforeEach(() => {
  db = abrirDb(":memory:");
  reembolsar.mockClear();
  emitir.mockClear();
  s = crearServicio();
});

const retiro = (extra: Partial<NuevoPedido> = {}) =>
  s.crearPedido(LOCAL, { modalidad: "retiro", comensal: "Ana", telefono: "9 8765 4321", items: ITEMS, ...extra });

async function despacho() {
  const cotizacion = await s.cotizar(LOCAL, DIRECCION);
  return s.crearPedido(LOCAL, {
    modalidad: "despacho", comensal: "Ana", telefono: "+56987654321",
    direccion: DIRECCION, cotizacionId: cotizacion.id, items: ITEMS,
  });
}

const aviso = (p: Pedido, id = "aviso-1", resultado: "aprobado" | "rechazado" = "aprobado") => ({
  id, pedidoId: p.id, pagoId: `pago-${id}`, monto: p.total, resultado,
});

async function hastaListo(p: Pedido) {
  s.registrarPago(aviso(p));
  await s.ejecutar(LOCAL, p.id, { accion: "aceptar" });
  await s.ejecutar(LOCAL, p.id, { accion: "preparar" });
  return s.ejecutar(LOCAL, p.id, { accion: "marcar_listo" });
}

describe("total", () => {
  it("lo calcula el servidor e ignora precios enviados por el navegador", () => {
    const p = retiro({ items: [{ productoId: 1, cantidad: 2, precio: 1 } as never, ITEMS[1]] });
    expect(p).toMatchObject({ subtotal: SUBTOTAL, envio: 0, total: SUBTOTAL, telefono: "+56987654321" });
  });

  it("suma el envío cotizado", async () => {
    expect(await despacho()).toMatchObject({ envio: TARIFA_SIMULADA, total: SUBTOTAL + TARIFA_SIMULADA });
  });

  it("rechaza una cotización de otra dirección o vencida", async () => {
    const c = await s.cotizar(LOCAL, DIRECCION);
    const pedir = (calle: string) =>
      retiro({ modalidad: "despacho", cotizacionId: c.id, direccion: { ...DIRECCION, calle } });
    expect(() => pedir("Otra calle 99")).toThrow("cotizacion_vencida");
    db.prepare("UPDATE cotizaciones SET expira = '2020-01-01T00:00:00Z'").run();
    expect(() => pedir(DIRECCION.calle)).toThrow("cotizacion_vencida");
  });

  it("rechaza carritos vacíos, cantidades inválidas y productos inexistentes", () => {
    expect(() => retiro({ items: [] })).toThrow("carrito_vacio");
    for (const cantidad of [0, -1, 1.5]) expect(() => retiro({ items: [{ productoId: 1, cantidad }] })).toThrow("datos_invalidos");
    expect(() => retiro({ items: [{ productoId: 999, cantidad: 1 }] })).toThrow("datos_invalidos");
  });
});

describe("pago", () => {
  it("un aviso repetido no se procesa dos veces", () => {
    const p = retiro();
    s.registrarPago(aviso(p));
    expect(s.registrarPago(aviso(p)).historial.map((h) => h.estado)).toEqual(["pendiente_pago", "pagado"]);
  });

  it("permite reintentar tras un rechazo, y un rechazo atrasado no deshace el pago", () => {
    const p = retiro();
    expect(s.registrarPago(aviso(p, "a", "rechazado")).estado).toBe("pago_fallido");
    expect(s.registrarPago(aviso(p, "b")).estado).toBe("pagado");
    expect(s.registrarPago(aviso(p, "c", "rechazado")).estado).toBe("pagado");
  });

  it("no acepta un monto distinto al total", () => {
    const p = retiro();
    expect(() => s.registrarPago({ ...aviso(p), monto: 1 })).toThrow("monto_no_coincide");
    expect(s.pedido(p.id).estado).toBe("pendiente_pago");
  });

  it("el restaurante no ve pedidos sin pagar", () => {
    const p = retiro();
    expect(s.pedidos(LOCAL)).toHaveLength(0);
    s.registrarPago(aviso(p));
    expect(s.pedidos(LOCAL)).toHaveLength(1);
  });
});

describe("caja", () => {
  it("un pedido antiguo sin atender no desaparece aunque haya muchos terminados", async () => {
    const antiguo = retiro();
    s.registrarPago(aviso(antiguo, "antiguo"));
    for (let i = 0; i < 70; i++) {
      const p = retiro();
      s.registrarPago(aviso(p, `a${i}`));
      await s.ejecutar(LOCAL, p.id, { accion: "rechazar", motivo: "cerrando" });
    }
    const lista = s.pedidos(LOCAL);
    expect(lista).toHaveLength(51);
    expect(lista.at(-1)?.id).toBe(antiguo.id);
  });

  it("al aceptar emite la boleta", async () => {
    const p = retiro();
    s.registrarPago(aviso(p));
    expect(s.pedido(p.id).boletaFolio).toBeNull();
    expect((await s.ejecutar(LOCAL, p.id, { accion: "aceptar" })).boletaFolio).toMatch(/^\d{6}$/);
  });

  it("al rechazar reembolsa el total una sola vez y no emite boleta", async () => {
    const p = retiro();
    s.registrarPago(aviso(p));
    const rechazar = () => s.ejecutar(LOCAL, p.id, { accion: "rechazar", motivo: "cocina_saturada" });
    const resultados = await Promise.allSettled([rechazar(), rechazar()]);
    expect(resultados.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(reembolsar).toHaveBeenCalledExactlyOnceWith("pago-aviso-1", p.total);
    expect(s.pedido(p.id)).toMatchObject({ estado: "rechazado", boletaFolio: null, reembolsoId: expect.any(String) });
  });

  it("no puede operar pedidos de otro restaurante", async () => {
    db.prepare("INSERT INTO restaurantes VALUES (2, 'otro', 'Otro', '别家', '+56911111111', '{}')").run();
    const p = retiro();
    s.registrarPago(aviso(p));
    await expect(s.ejecutar("otro", p.id, { accion: "aceptar" })).rejects.toThrow("no_encontrado");
    expect(s.pedidos("otro")).toHaveLength(0);
  });
});

describe("lista de caja", () => {
  it("la consulta SQL trae todo lo que esperaCaja() considera pendiente", () => {
    const p = retiro();
    // Más nuevos y terminados: llenan el cupo de últimos, así el pedido solo aparece si la consulta lo da por pendiente.
    for (let i = 0; i < 50; i++) retiro();
    db.prepare("UPDATE pedidos SET estado = 'entregado', boleta_folio = '1' WHERE id <> ?").run(p.id);
    const cambiar = db.prepare(
      "UPDATE pedidos SET estado = ?, modalidad = ?, envio = ?, reembolso_id = ?, boleta_folio = ?, nota_credito_folio = ? WHERE id = ?",
    );

    const perdidos: string[] = [];
    let pendientes = 0;
    for (const estado of ["pagado", "rechazado", "aceptado", "en_preparacion", "listo", "en_camino", "entregado", "entrega_fallida", "cancelado"])
      for (const [modalidad, envio] of [["retiro", 0], ["retiro", 3500], ["despacho", 3500]] as const)
        for (const reembolso of [null, "r"])
          for (const boleta of [null, "b"])
            for (const nota of [null, "n"]) {
              cambiar.run(estado, modalidad, envio, reembolso, boleta, nota, p.id);
              if (!esperaCaja(s.pedido(p.id))) continue;
              pendientes++;
              if (!s.pedidos(LOCAL).some(({ id }) => id === p.id)) perdidos.push([estado, modalidad, envio, reembolso, boleta, nota].join(" "));
            }
    expect(pendientes).toBeGreaterThan(0);
    expect(perdidos).toEqual([]);
  });
});

describe("cancelación", () => {
  it("caja puede cancelar mientras se prepara y devuelve todo, pero no un retiro listo", async () => {
    for (const pasos of [["aceptar"], ["aceptar", "preparar"]] as const) {
      const p = retiro();
      s.registrarPago(aviso(p, `aviso-${p.id}`));
      for (const accion of pasos) await s.ejecutar(LOCAL, p.id, { accion });
      const cancelado = await s.ejecutar(LOCAL, p.id, { accion: "cancelar" });
      expect(cancelado).toMatchObject({ estado: "cancelado", reembolsoId: expect.any(String), notaCreditoFolio: expect.any(String) });
      expect(canceladoEnCocina(cancelado)).toBe(pasos.length === 1 ? "aceptado" : "en_preparacion");
      expect(reembolsar).toHaveBeenLastCalledWith(`pago-aviso-${p.id}`, p.total);
    }
    const listo = retiro();
    await hastaListo(listo);
    await expect(s.ejecutar(LOCAL, listo.id, { accion: "cancelar" })).rejects.toThrow("transicion_invalida");
  });
});

describe("trámites pendientes", () => {
  it("un reembolso que falló queda en la lista de caja y se puede reintentar", async () => {
    const p = retiro();
    s.registrarPago(aviso(p));
    reembolsar.mockRejectedValueOnce(new Error("TUU no responde"));
    const rechazado = await s.ejecutar(LOCAL, p.id, { accion: "rechazar", motivo: "cerrando" });
    expect(pendienteDe(rechazado)).toBe("reembolso");
    expect(s.pedidos(LOCAL)).toHaveLength(1);
    expect(pendienteDe(await s.ejecutar(LOCAL, p.id, { accion: "completar_pendientes" }))).toBeNull();
    await s.ejecutar(LOCAL, p.id, { accion: "completar_pendientes" });
    expect(reembolsar).toHaveBeenCalledTimes(2);
  });

  it("una boleta que falló no detiene el pedido y se puede reintentar", async () => {
    const p = retiro();
    s.registrarPago(aviso(p));
    emitir.mockRejectedValueOnce(new Error("sin conexión"));
    const aceptado = await s.ejecutar(LOCAL, p.id, { accion: "aceptar" });
    expect(aceptado.estado).toBe("aceptado");
    expect(pendienteDe(aceptado)).toBe("boleta");
    expect((await s.ejecutar(LOCAL, p.id, { accion: "completar_pendientes" })).boletaFolio).toMatch(/^\d{6}$/);
  });
});

describe("estados", () => {
  it("no permite saltarse pasos", async () => {
    const p = retiro();
    await expect(s.ejecutar(LOCAL, p.id, { accion: "aceptar" })).rejects.toThrow("transicion_invalida");
    s.registrarPago(aviso(p));
    for (const accion of ["preparar", "marcar_listo", "entregar_en_local"] as const)
      await expect(s.ejecutar(LOCAL, p.id, { accion })).rejects.toThrow("transicion_invalida");
  });

  it("recorrido completo con despacho", async () => {
    const p = await despacho();
    expect((await hastaListo(p)).reparto).toMatchObject({ estado: "hacia_restaurante", costo: TARIFA_SIMULADA });
    await expect(s.ejecutar(LOCAL, p.id, { accion: "entregar_en_local" })).rejects.toThrow("transicion_invalida");
    expect((await s.ejecutar(LOCAL, p.id, { accion: "avanzar_reparto" })).estado).toBe("en_camino");
    const final = await s.ejecutar(LOCAL, p.id, { accion: "avanzar_reparto" });
    expect(final.historial.map((h) => h.estado)).toEqual([
      "pendiente_pago", "pagado", "aceptado", "en_preparacion", "listo", "en_camino", "entregado",
    ]);
  });

  it("recorrido completo con retiro, sin repartidor", async () => {
    const p = retiro();
    expect((await hastaListo(p)).reparto).toBeNull();
    expect((await s.ejecutar(LOCAL, p.id, { accion: "entregar_en_local" })).estado).toBe("entregado");
  });
});

describe("reparto externo", () => {
  const externo = (estado: EstadoReparto): EstadoExterno => ({ id: "del_1", estado, repartidor: null, seguimientoUrl: null });

  it("si falla la solicitud el pedido sigue listo y caja puede reintentar", async () => {
    const solicitar = vi.fn(repartoSimulado.solicitar).mockRejectedValueOnce(new Error("sin repartidores"));
    s = crearServicio({ ...repartoSimulado, solicitar });
    const p = await despacho();
    expect(await hastaListo(p)).toMatchObject({ estado: "listo", reparto: { estado: "error", error: "sin repartidores" } });
    expect((await s.ejecutar(LOCAL, p.id, { accion: "reintentar_reparto" })).reparto?.estado).toBe("hacia_restaurante");
    // Tras un error no se sabe si Uber alcanzó a crear el reparto: se repite la misma clave.
    expect(solicitar.mock.calls[0][0].claveIdempotencia).toBe(solicitar.mock.calls[1][0].claveIdempotencia);
    await expect(s.ejecutar(LOCAL, p.id, { accion: "reintentar_reparto" })).rejects.toThrow("transicion_invalida");
  });

  it("si Uber avanza varios pasos entre consultas, el pedido los registra todos", async () => {
    s = crearServicio({ ...repartoSimulado, consultar: async () => externo("entregado") });
    const p = await despacho();
    await hastaListo(p);
    await s.sincronizarReparto();
    expect(s.pedido(p.id).historial.slice(-2).map((h) => h.estado)).toEqual(["en_camino", "entregado"]);
  });

  it("si Uber cancela antes de retirar se puede pedir otro reparto; después, la entrega falla", async () => {
    let estado: EstadoReparto = "cancelado";
    const solicitar = vi.fn(repartoSimulado.solicitar);
    s = crearServicio({ ...repartoSimulado, solicitar, consultar: async () => externo(estado) });
    const p = await despacho();
    await hastaListo(p);
    await s.sincronizarReparto();
    expect(s.pedido(p.id)).toMatchObject({ estado: "listo", reparto: { estado: "cancelado" } });

    await s.ejecutar(LOCAL, p.id, { accion: "reintentar_reparto" });
    expect(solicitar.mock.calls[0][0].claveIdempotencia).not.toBe(solicitar.mock.calls[1][0].claveIdempotencia);
    await s.ejecutar(LOCAL, p.id, { accion: "avanzar_reparto" });
    vi.useFakeTimers({ now: Date.now() + 6_000 });
    await s.sincronizarReparto();
    vi.useRealTimers();
    expect(s.pedido(p.id).estado).toBe("entrega_fallida");
  });

  const uberCaido = () => crearServicio({ ...repartoSimulado, solicitar: async () => { throw new Error("sin repartidores"); } });

  it("sin repartidor se puede pasar a retiro y se devuelve solo el envío", async () => {
    s = uberCaido();
    const p = await despacho();
    await hastaListo(p);
    const enRetiro = await s.ejecutar(LOCAL, p.id, { accion: "pasar_a_retiro" });
    expect(enRetiro).toMatchObject({ estado: "listo", modalidad: "retiro", reembolsoId: expect.any(String), notaCreditoFolio: expect.any(String) });
    expect(reembolsar).toHaveBeenCalledExactlyOnceWith("pago-aviso-1", TARIFA_SIMULADA);
    await expect(s.ejecutar(LOCAL, p.id, { accion: "cancelar" })).rejects.toThrow("transicion_invalida");
    await expect(s.ejecutar(LOCAL, p.id, { accion: "reintentar_reparto" })).rejects.toThrow("transicion_invalida");
    expect((await s.ejecutar(LOCAL, p.id, { accion: "entregar_en_local" })).estado).toBe("entregado");
  });

  it("sin repartidor se puede cancelar y se devuelve todo una sola vez", async () => {
    s = uberCaido();
    const p = await despacho();
    await hastaListo(p);
    const cancelar = () => s.ejecutar(LOCAL, p.id, { accion: "cancelar" });
    const resultados = await Promise.allSettled([cancelar(), cancelar()]);
    expect(resultados.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(reembolsar).toHaveBeenCalledExactlyOnceWith("pago-aviso-1", p.total);
    expect(s.pedido(p.id)).toMatchObject({ estado: "cancelado", notaCreditoFolio: expect.any(String) });
  });

  it("una entrega fallida que se retira en el local devuelve solo el envío", async () => {
    const p = await despacho();
    await hastaListo(p);
    db.prepare("UPDATE pedidos SET estado = 'entrega_fallida' WHERE id = ?").run(p.id);
    const final = await s.ejecutar(LOCAL, p.id, { accion: "entregar_en_local" });
    expect(final).toMatchObject({ estado: "entregado", notaCreditoFolio: expect.any(String) });
    expect(reembolsar).toHaveBeenCalledExactlyOnceWith("pago-aviso-1", TARIFA_SIMULADA);
  });

  it("una entrega fallida se puede reembolsar", async () => {
    const p = await despacho();
    await hastaListo(p);
    await expect(s.ejecutar(LOCAL, p.id, { accion: "cancelar" })).rejects.toThrow("transicion_invalida");
    db.prepare("UPDATE pedidos SET estado = 'entrega_fallida' WHERE id = ?").run(p.id);
    expect((await s.ejecutar(LOCAL, p.id, { accion: "cancelar" })).estado).toBe("cancelado");
    expect(reembolsar).toHaveBeenCalledExactlyOnceWith("pago-aviso-1", p.total);
  });

  it("si el servidor se cae pidiendo el reparto, al volver se puede reintentar con la misma clave", async () => {
    const solicitar = vi.fn(repartoSimulado.solicitar);
    // Nunca responde, como si el proceso muriera esperando a Uber.
    solicitar.mockImplementationOnce(() => new Promise(() => {}));
    s = crearServicio({ ...repartoSimulado, solicitar });
    const p = await despacho();
    void hastaListo(p);
    await vi.waitFor(() => expect(solicitar).toHaveBeenCalled());
    expect(s.pedido(p.id).reparto?.estado).toBe("solicitando");

    s = crearServicio({ ...repartoSimulado, solicitar });
    expect(s.pedido(p.id).reparto?.estado).toBe("error");
    expect((await s.ejecutar(LOCAL, p.id, { accion: "reintentar_reparto" })).reparto?.estado).toBe("hacia_restaurante");
    expect(solicitar.mock.calls[0][0].claveIdempotencia).toBe(solicitar.mock.calls[1][0].claveIdempotencia);
  });
});
