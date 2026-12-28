import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { COMUNAS } from "./comunas";
import { transaccion } from "./db";
import { ErrorNegocio } from "./errores";
import { montoReembolso, pendienteDe, puedeCancelar, puedePasar } from "./estados";
import type { Boletas, EstadoExterno, Pagos, Punto, Reparto } from "./proveedores/tipos";
import type {
  Cotizacion,
  Direccion,
  Estado,
  EstadoReparto,
  ItemPedido,
  Modalidad,
  MotivoRechazo,
  Pedido,
  Producto,
  ProveedorReparto,
  Restaurante,
} from "./tipos";

interface Dependencias {
  db: DatabaseSync;
  pagos: Pagos;
  boletas: Boletas;
  reparto: Reparto;
}

export interface NuevoPedido {
  modalidad: Modalidad;
  comensal: string;
  telefono: string;
  direccion?: Direccion;
  cotizacionId?: string;
  nota?: string;
  items: { productoId: number; cantidad: number }[];
}

export interface AvisoPago {
  id: string;
  pedidoId: string;
  pagoId: string;
  monto: number;
  resultado: "aprobado" | "rechazado";
}

export type Accion =
  | {
      accion:
        | "aceptar"
        | "preparar"
        | "marcar_listo"
        | "entregar_en_local"
        | "reintentar_reparto"
        | "pasar_a_retiro"
        | "cancelar"
        | "completar_pendientes"
        | "avanzar_reparto";
    }
  | { accion: "rechazar"; motivo: MotivoRechazo };

interface FilaPedido {
  id: string;
  restaurante_id: number;
  numero: number;
  estado: Estado;
  modalidad: Modalidad;
  comensal: string;
  telefono: string;
  direccion: string | null;
  nota: string;
  subtotal: number;
  envio: number;
  total: number;
  motivo_rechazo: MotivoRechazo | null;
  pago_id: string | null;
  reembolso_id: string | null;
  boleta_folio: string | null;
  nota_credito_folio: string | null;
  reparto_proveedor: ProveedorReparto | null;
  reparto_id: string | null;
  reparto_estado: EstadoReparto | null;
  reparto_costo: number | null;
  reparto_repartidor: string | null;
  reparto_url: string | null;
  reparto_error: string | null;
  reparto_intento: number;
  creado: string;
}

const MOTIVOS: MotivoRechazo[] = ["sin_producto", "cocina_saturada", "cerrando"];

const MAXIMO_TERMINADOS = 50;

// El sandbox de Uber admite 200 consultas cada 10 minutos en total, no por pedido.
const PAUSA_CONSULTA_MS = 5_000;

export class ServicioPedidos {
  private readonly db: DatabaseSync;
  private readonly pagos: Pagos;
  private readonly boletas: Boletas;
  private readonly reparto: Reparto;
  private ultimaConsulta = 0;

  constructor({ db, pagos, boletas, reparto }: Dependencias) {
    this.db = db;
    this.pagos = pagos;
    this.boletas = boletas;
    this.reparto = reparto;
    this.recuperarRepartos();
  }

  get proveedorReparto(): ProveedorReparto {
    return this.reparto.nombre;
  }

  restaurante(slug: string): Restaurante {
    const fila = this.db.prepare("SELECT * FROM restaurantes WHERE slug = ?").get(slug);
    if (!fila) throw new ErrorNegocio("no_encontrado");
    return {
      id: fila.id as number,
      slug: fila.slug as string,
      nombre: fila.nombre as string,
      nombreZh: fila.nombre_zh as string,
      telefono: fila.telefono as string,
      direccion: JSON.parse(fila.direccion as string),
    };
  }

  carta(slug: string): Producto[] {
    return this.db
      .prepare(
        `SELECT id, categoria, categoria_zh AS categoriaZh, nombre, nombre_zh AS nombreZh,
                descripcion, descripcion_zh AS descripcionZh, precio
         FROM productos WHERE restaurante_id = ? ORDER BY id`,
      )
      .all(this.restaurante(slug).id)
      .map((fila) => ({ ...fila }) as unknown as Producto);
  }

  async cotizar(slug: string, direccion: Direccion): Promise<Cotizacion> {
    const restaurante = this.restaurante(slug);
    const destino = validarDireccion(direccion);
    let cotizacion: Cotizacion;
    try {
      cotizacion = await this.reparto.cotizar(puntoDe(restaurante), destino);
    } catch (error) {
      console.error("No se pudo cotizar el despacho:", mensaje(error));
      throw error instanceof ErrorNegocio ? error : new ErrorNegocio("despacho_no_disponible");
    }
    this.db
      .prepare("INSERT INTO cotizaciones (id, restaurante_id, proveedor, direccion, monto, expira) VALUES (?, ?, ?, ?, ?, ?)")
      .run(cotizacion.id, restaurante.id, cotizacion.proveedor, JSON.stringify(destino), cotizacion.monto, cotizacion.expira);
    return cotizacion;
  }

  crearPedido(slug: string, nuevo: NuevoPedido): Pedido {
    const restaurante = this.restaurante(slug);
    const comensal = texto(nuevo.comensal, 80);
    if (!comensal || !["despacho", "retiro"].includes(nuevo.modalidad)) throw new ErrorNegocio("datos_invalidos");
    const telefono = validarTelefono(nuevo.telefono);
    const direccion = nuevo.modalidad === "despacho" ? validarDireccion(nuevo.direccion) : null;

    const id = randomUUID();
    transaccion(this.db, () => {
      // Precios y envío salen de la base: el navegador solo dice qué quiere.
      const items = this.resolverItems(restaurante.id, nuevo.items);
      const subtotal = items.reduce((suma, i) => suma + i.precio * i.cantidad, 0);
      const envio = direccion ? this.envioCotizado(restaurante.id, nuevo.cotizacionId, direccion) : 0;
      const { numero } = this.db
        .prepare("SELECT coalesce(max(numero), 100) + 1 AS numero FROM pedidos WHERE restaurante_id = ?")
        .get(restaurante.id) as { numero: number };
      this.db
        .prepare(
          `INSERT INTO pedidos (id, restaurante_id, numero, estado, modalidad, comensal, telefono, direccion, nota,
                                subtotal, envio, total, creado)
           VALUES (?, ?, ?, 'pendiente_pago', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          id, restaurante.id, numero, nuevo.modalidad, comensal, telefono,
          direccion && JSON.stringify(direccion), texto(nuevo.nota, 200),
          subtotal, envio, subtotal + envio, new Date().toISOString(),
        );
      const insertar = this.db.prepare(
        "INSERT INTO pedido_items (pedido_id, producto_id, nombre, nombre_zh, precio, cantidad) VALUES (?, ?, ?, ?, ?, ?)",
      );
      for (const i of items) insertar.run(id, i.productoId, i.nombre, i.nombreZh, i.precio, i.cantidad);
      this.anotar(id, "pendiente_pago");
    });
    return this.pedido(id);
  }

  /** Procesa un aviso de la pasarela. Puede llegar repetido o fuera de orden. */
  registrarPago(aviso: AvisoPago): Pedido {
    transaccion(this.db, () => {
      const fila = this.fila(aviso.pedidoId);
      if (aviso.monto !== fila.total) throw new ErrorNegocio("monto_no_coincide");
      const { changes } = this.db
        .prepare("INSERT OR IGNORE INTO avisos_pago (id, pedido_id, recibido) VALUES (?, ?, ?)")
        .run(aviso.id, fila.id, new Date().toISOString());
      if (!changes) return;

      const destino: Estado = aviso.resultado === "aprobado" ? "pagado" : "pago_fallido";
      // Un rechazo atrasado no puede deshacer un pago que ya se aprobó.
      if (!puedePasar(fila.estado, destino, fila.modalidad)) return;
      this.cambiarEstado(fila, destino);
      if (destino === "pagado") this.db.prepare("UPDATE pedidos SET pago_id = ? WHERE id = ?").run(aviso.pagoId, fila.id);
    });
    return this.pedido(aviso.pedidoId);
  }

  async ejecutar(slug: string, pedidoId: string, orden: Accion): Promise<Pedido> {
    const fila = this.fila(pedidoId);
    if (fila.restaurante_id !== this.restaurante(slug).id) throw new ErrorNegocio("no_encontrado");

    switch (orden.accion) {
      case "aceptar":
        this.cambiarEstado(fila, "aceptado");
        await this.completarPendientes(fila.id);
        break;
      case "rechazar":
        if (!MOTIVOS.includes(orden.motivo)) throw new ErrorNegocio("datos_invalidos");
        // Primero se cierra el pedido: un doble clic no alcanza a pedir dos reembolsos.
        this.cambiarEstado(fila, "rechazado");
        this.db.prepare("UPDATE pedidos SET motivo_rechazo = ? WHERE id = ?").run(orden.motivo, fila.id);
        await this.completarPendientes(fila.id);
        break;
      case "preparar":
        this.cambiarEstado(fila, "en_preparacion");
        break;
      case "marcar_listo":
        this.cambiarEstado(fila, "listo");
        if (fila.modalidad === "despacho") await this.solicitarReparto(fila.id);
        break;
      case "entregar_en_local":
        if (fila.modalidad !== "retiro" && fila.estado !== "entrega_fallida") throw new ErrorNegocio("transicion_invalida");
        transaccion(this.db, () => {
          this.cambiarEstado(fila, "entregado");
          // Si el despacho falló y lo buscó en el local, terminó siendo un retiro: se devuelve el envío.
          this.db.prepare("UPDATE pedidos SET modalidad = 'retiro' WHERE id = ?").run(fila.id);
        });
        await this.completarPendientes(fila.id);
        break;
      case "reintentar_reparto":
        await this.solicitarReparto(fila.id);
        break;
      case "pasar_a_retiro":
        this.pasarARetiro(fila.id);
        await this.completarPendientes(fila.id);
        break;
      case "cancelar":
        if (!puedeCancelar(this.pedido(fila.id))) throw new ErrorNegocio("transicion_invalida");
        this.cambiarEstado(fila, "cancelado");
        await this.completarPendientes(fila.id);
        break;
      case "completar_pendientes":
        await this.completarPendientes(fila.id);
        break;
      case "avanzar_reparto":
        this.avanzarRepartoSimulado(fila);
        break;
      default:
        throw new ErrorNegocio("datos_invalidos");
    }
    return this.pedido(pedidoId);
  }

  pedido(id: string): Pedido {
    const f = this.fila(id);
    const items = this.db
      .prepare("SELECT producto_id AS productoId, nombre, nombre_zh AS nombreZh, precio, cantidad FROM pedido_items WHERE pedido_id = ?")
      .all(id)
      .map((i) => ({ ...i }) as unknown as ItemPedido);
    const historial = this.db
      .prepare("SELECT estado, fecha FROM pedido_historial WHERE pedido_id = ? ORDER BY id")
      .all(id)
      .map((h) => ({ ...h }) as unknown as Pedido["historial"][number]);
    return {
      id: f.id,
      numero: f.numero,
      estado: f.estado,
      modalidad: f.modalidad,
      comensal: f.comensal,
      telefono: f.telefono,
      direccion: f.direccion ? JSON.parse(f.direccion) : null,
      nota: f.nota,
      items,
      subtotal: f.subtotal,
      envio: f.envio,
      total: f.total,
      motivoRechazo: f.motivo_rechazo,
      reembolsoId: f.reembolso_id,
      boletaFolio: f.boleta_folio,
      notaCreditoFolio: f.nota_credito_folio,
      reparto:
        f.reparto_proveedor && f.reparto_estado
          ? {
              proveedor: f.reparto_proveedor,
              estado: f.reparto_estado,
              costo: f.reparto_costo,
              repartidor: f.reparto_repartidor,
              seguimientoUrl: f.reparto_url,
              error: f.reparto_error,
            }
          : null,
      historial,
      creado: f.creado,
    };
  }

  /** Todos los pedidos que esperan algo y los últimos terminados. Los que no se han pagado no existen para el restaurante. */
  pedidos(slug: string): Pedido[] {
    const { id } = this.restaurante(slug);
    return this.db
      .prepare(
        `SELECT id, numero FROM pedidos
         WHERE restaurante_id = ? AND (
           estado IN ('pagado', 'aceptado', 'en_preparacion', 'listo', 'en_camino', 'entrega_fallida')
           OR (estado IN ('rechazado', 'cancelado') AND reembolso_id IS NULL)
           OR (estado IN ('rechazado', 'cancelado') AND boleta_folio IS NOT NULL AND nota_credito_folio IS NULL)
           OR (estado = 'entregado' AND boleta_folio IS NULL)
           OR (modalidad = 'retiro' AND envio > 0 AND (reembolso_id IS NULL OR nota_credito_folio IS NULL))
         )
         UNION
         SELECT * FROM (
           SELECT id, numero FROM pedidos
           WHERE restaurante_id = ? AND estado IN ('entregado', 'rechazado', 'cancelado')
           ORDER BY numero DESC LIMIT ${MAXIMO_TERMINADOS}
         )
         ORDER BY numero DESC`,
      )
      .all(id, id)
      .map((f) => this.pedido(f.id as string));
  }

  /** Consulta a lo más un reparto por vez, empezando por el que lleva más tiempo sin revisarse. */
  async sincronizarReparto(): Promise<void> {
    const ahora = Date.now();
    if (ahora - this.ultimaConsulta < PAUSA_CONSULTA_MS) return;
    const f = this.db
      .prepare(
        `SELECT id, reparto_id FROM pedidos
         WHERE estado IN ('listo', 'en_camino') AND reparto_proveedor = ?
           AND reparto_estado IN ('buscando', 'hacia_restaurante', 'retirado')
         ORDER BY reparto_consultado LIMIT 1`,
      )
      .get(this.reparto.nombre) as { id: string; reparto_id: string } | undefined;
    if (!f) return;
    this.ultimaConsulta = ahora;
    this.db.prepare("UPDATE pedidos SET reparto_consultado = ? WHERE id = ?").run(ahora, f.id);
    try {
      const externo = await this.reparto.consultar(f.reparto_id);
      if (externo) this.aplicarReparto(f.id, externo);
    } catch (error) {
      // El pedido conserva su último estado conocido y se vuelve a consultar.
      console.error("No se pudo consultar el reparto:", mensaje(error));
    }
  }

  /** Resuelve reembolso, boleta y nota de crédito. Lo que falle queda pendiente y caja puede reintentarlo. */
  private async completarPendientes(id: string) {
    try {
      for (let p = this.pedido(id), falta = pendienteDe(p); falta; p = this.pedido(id), falta = pendienteDe(p)) {
        if (falta === "reembolso") {
          const { id: reembolsoId } = await this.pagos.reembolsar(this.fila(id).pago_id!, montoReembolso(p));
          this.db.prepare("UPDATE pedidos SET reembolso_id = ? WHERE id = ?").run(reembolsoId, id);
        } else if (falta === "boleta") {
          const { folio } = await this.boletas.emitir({ pedidoId: id, total: p.total });
          this.db.prepare("UPDATE pedidos SET boleta_folio = ? WHERE id = ?").run(folio, id);
        } else {
          const { folio } = await this.boletas.notaCredito({ pedidoId: id, boletaFolio: p.boletaFolio!, monto: montoReembolso(p) });
          this.db.prepare("UPDATE pedidos SET nota_credito_folio = ? WHERE id = ?").run(folio, id);
        }
      }
    } catch (error) {
      console.error("Trámite pendiente:", mensaje(error));
    }
  }

  /** El comensal ya aceptó por teléfono ir a buscarlo. Conserva el envío pagado para poder devolverlo. */
  private pasarARetiro(id: string) {
    const { changes } = this.db
      .prepare(
        `UPDATE pedidos SET modalidad = 'retiro'
         WHERE id = ? AND estado = 'listo' AND modalidad = 'despacho' AND reparto_estado IN ('error', 'cancelado')`,
      )
      .run(id);
    if (!changes) throw new ErrorNegocio("transicion_invalida");
  }

  /** Al partir no hay solicitudes en curso: si alguna figura así, el servidor se cayó antes de la respuesta. */
  private recuperarRepartos() {
    this.db
      .prepare(
        `UPDATE pedidos SET reparto_estado = 'error', reparto_proveedor = ?,
                reparto_error = 'El servidor se reinició mientras se pedía el repartidor.'
         WHERE estado = 'listo' AND modalidad = 'despacho' AND (reparto_estado IS NULL OR reparto_estado = 'solicitando')`,
      )
      .run(this.reparto.nombre);
  }

  private async solicitarReparto(pedidoId: string) {
    const { changes } = this.db
      .prepare(
        `UPDATE pedidos SET reparto_estado = 'solicitando', reparto_proveedor = ?, reparto_error = NULL,
                reparto_repartidor = NULL, reparto_url = NULL,
                reparto_intento = reparto_intento + (reparto_estado IS NOT 'error')
         WHERE id = ? AND estado = 'listo' AND modalidad = 'despacho'
           AND (reparto_estado IS NULL OR reparto_estado IN ('error', 'cancelado'))`,
      )
      .run(this.reparto.nombre, pedidoId);
    if (!changes) throw new ErrorNegocio("transicion_invalida");

    const pedido = this.pedido(pedidoId);
    const { restaurante_id, reparto_intento } = this.fila(pedidoId);
    const { slug } = this.db.prepare("SELECT slug FROM restaurantes WHERE id = ?").get(restaurante_id) as { slug: string };
    const origen = puntoDe(this.restaurante(slug));
    try {
      // La cotización del checkout dura 15 minutos y a esta altura suele estar vencida.
      const cotizacion = await this.reparto.cotizar(origen, pedido.direccion!);
      const externo = await this.reparto.solicitar({
        cotizacionId: cotizacion.id,
        claveIdempotencia: `${pedido.id}-${reparto_intento}`,
        referencia: String(pedido.numero),
        origen,
        destino: { nombre: pedido.comensal, telefono: pedido.telefono, direccion: pedido.direccion! },
        items: pedido.items,
        valor: pedido.subtotal,
      });
      this.db
        .prepare("UPDATE pedidos SET reparto_id = ?, reparto_costo = ? WHERE id = ?")
        .run(externo.id, cotizacion.monto, pedido.id);
      this.aplicarReparto(pedido.id, externo);
    } catch (error) {
      this.db
        .prepare("UPDATE pedidos SET reparto_estado = 'error', reparto_error = ? WHERE id = ?")
        .run(mensaje(error), pedido.id);
    }
  }

  private avanzarRepartoSimulado(fila: FilaPedido) {
    const siguiente: Partial<Record<EstadoReparto, EstadoReparto>> = {
      hacia_restaurante: "retirado",
      retirado: "entregado",
    };
    const estado = fila.reparto_estado && siguiente[fila.reparto_estado];
    if (fila.reparto_proveedor !== "simulado" || !estado) throw new ErrorNegocio("transicion_invalida");
    this.aplicarReparto(fila.id, {
      id: fila.reparto_id!,
      estado,
      repartidor: fila.reparto_repartidor,
      seguimientoUrl: null,
    });
  }

  private aplicarReparto(pedidoId: string, externo: EstadoExterno) {
    transaccion(this.db, () => {
      this.db
        .prepare(
          `UPDATE pedidos SET reparto_estado = ?, reparto_repartidor = coalesce(?, reparto_repartidor),
                  reparto_url = coalesce(?, reparto_url) WHERE id = ?`,
        )
        .run(externo.estado, externo.repartidor, externo.seguimientoUrl, pedidoId);

      let fila = this.fila(pedidoId);
      // Entre dos consultas Uber puede avanzar más de un paso.
      if (fila.estado === "listo" && (externo.estado === "retirado" || externo.estado === "entregado")) {
        this.cambiarEstado(fila, "en_camino");
        fila = this.fila(pedidoId);
      }
      if (fila.estado === "en_camino" && externo.estado === "entregado") this.cambiarEstado(fila, "entregado");
      if (fila.estado === "en_camino" && externo.estado === "cancelado") this.cambiarEstado(fila, "entrega_fallida");
    });
  }

  private cambiarEstado(fila: FilaPedido, hacia: Estado) {
    if (!puedePasar(fila.estado, hacia, fila.modalidad)) throw new ErrorNegocio("transicion_invalida");
    // La condición sobre el estado previo hace que solo gane uno de dos clics simultáneos.
    const { changes } = this.db
      .prepare("UPDATE pedidos SET estado = ? WHERE id = ? AND estado = ?")
      .run(hacia, fila.id, fila.estado);
    if (!changes) throw new ErrorNegocio("transicion_invalida");
    this.anotar(fila.id, hacia);
  }

  private anotar(pedidoId: string, estado: Estado) {
    this.db
      .prepare("INSERT INTO pedido_historial (pedido_id, estado, fecha) VALUES (?, ?, ?)")
      .run(pedidoId, estado, new Date().toISOString());
  }

  private fila(id: string): FilaPedido {
    const fila = this.db.prepare("SELECT * FROM pedidos WHERE id = ?").get(id);
    if (!fila) throw new ErrorNegocio("no_encontrado");
    return fila as unknown as FilaPedido;
  }

  private resolverItems(restauranteId: number, pedidos: NuevoPedido["items"]): ItemPedido[] {
    if (!Array.isArray(pedidos) || pedidos.length === 0) throw new ErrorNegocio("carrito_vacio");
    if (new Set(pedidos.map((i) => i.productoId)).size !== pedidos.length) throw new ErrorNegocio("datos_invalidos");
    const buscar = this.db.prepare(
      "SELECT id AS productoId, nombre, nombre_zh AS nombreZh, precio FROM productos WHERE id = ? AND restaurante_id = ?",
    );
    return pedidos.map(({ productoId, cantidad }) => {
      if (!Number.isInteger(productoId) || !Number.isInteger(cantidad) || cantidad < 1 || cantidad > 50)
        throw new ErrorNegocio("datos_invalidos");
      const producto = buscar.get(productoId, restauranteId);
      if (!producto) throw new ErrorNegocio("datos_invalidos");
      return { ...producto, cantidad } as unknown as ItemPedido;
    });
  }

  private envioCotizado(restauranteId: number, id: string | undefined, direccion: Direccion): number {
    const c = this.db
      .prepare("SELECT direccion, monto, expira FROM cotizaciones WHERE id = ? AND restaurante_id = ?")
      .get(id ?? "", restauranteId);
    // Cotizar una dirección cercana y despachar a otra cobraría de menos.
    if (!c || c.direccion !== JSON.stringify(direccion) || new Date(c.expira as string).getTime() < Date.now())
      throw new ErrorNegocio("cotizacion_vencida");
    return c.monto as number;
  }
}

function puntoDe(r: Restaurante): Punto {
  return { nombre: r.nombre, telefono: r.telefono, direccion: r.direccion };
}

function texto(valor: unknown, maximo: number): string {
  return typeof valor === "string" ? valor.trim().slice(0, maximo) : "";
}

function validarDireccion(d: Direccion | undefined): Direccion {
  const calle = texto(d?.calle, 120);
  const detalle = texto(d?.detalle, 60);
  const comuna = texto(d?.comuna, 40);
  if (!calle || !Object.hasOwn(COMUNAS, comuna)) throw new ErrorNegocio("datos_invalidos");
  return detalle ? { calle, detalle, comuna } : { calle, comuna };
}

function validarTelefono(valor: unknown): string {
  const movil = texto(valor, 30).replace(/[\s()-]/g, "").match(/^(?:\+?56)?(9\d{8})$/);
  if (!movil) throw new ErrorNegocio("telefono_invalido");
  return `+56${movil[1]}`;
}

function mensaje(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
