import type { Cotizacion, Direccion, EstadoReparto, ItemPedido, ProveedorReparto } from "../tipos";

export interface Pagos {
  /** Repetir la solicitud para el mismo pago nunca devuelve dos veces. */
  reembolsar(pagoId: string, monto: number): Promise<{ id: string }>;
}

export interface Boletas {
  /** El mismo pedido nunca emite dos boletas ni dos notas de crédito. */
  emitir(datos: { pedidoId: string; total: number }): Promise<{ folio: string }>;
  notaCredito(datos: { pedidoId: string; boletaFolio: string; monto: number }): Promise<{ folio: string }>;
}

export interface Punto {
  nombre: string;
  telefono: string;
  direccion: Direccion;
}

export interface SolicitudReparto {
  cotizacionId: string;
  /** La misma clave nunca crea dos repartos. */
  claveIdempotencia: string;
  referencia: string;
  origen: Punto;
  destino: Punto;
  items: ItemPedido[];
  valor: number;
}

export interface EstadoExterno {
  id: string;
  estado: EstadoReparto;
  repartidor: string | null;
  seguimientoUrl: string | null;
}

export interface Reparto {
  readonly nombre: ProveedorReparto;
  cotizar(origen: Punto, destino: Direccion): Promise<Cotizacion>;
  solicitar(solicitud: SolicitudReparto): Promise<EstadoExterno>;
  /** `null` cuando el proveedor no tiene un estado propio que consultar. */
  consultar(id: string): Promise<EstadoExterno | null>;
}
