export type Idioma = "es" | "zh";
export type Modalidad = "despacho" | "retiro";
export type ProveedorReparto = "uber" | "simulado";

export type Estado =
  | "pendiente_pago"
  | "pago_fallido"
  | "pagado"
  | "rechazado"
  | "aceptado"
  | "en_preparacion"
  | "listo"
  | "en_camino"
  | "entregado"
  | "entrega_fallida"
  | "cancelado";

export type EstadoReparto =
  | "solicitando"
  | "buscando"
  | "hacia_restaurante"
  | "retirado"
  | "entregado"
  | "cancelado"
  | "error";

export type MotivoRechazo = "sin_producto" | "cocina_saturada" | "cerrando";

export interface Direccion {
  calle: string;
  detalle?: string;
  comuna: string;
}

export interface Restaurante {
  id: number;
  slug: string;
  nombre: string;
  nombreZh: string;
  telefono: string;
  direccion: Direccion;
}

export interface Producto {
  id: number;
  categoria: string;
  categoriaZh: string;
  nombre: string;
  nombreZh: string;
  descripcion: string;
  descripcionZh: string;
  precio: number;
}

export interface Cotizacion {
  id: string;
  proveedor: ProveedorReparto;
  monto: number;
  expira: string;
}

export interface ItemPedido {
  productoId: number;
  nombre: string;
  nombreZh: string;
  precio: number;
  cantidad: number;
}

export interface Pedido {
  id: string;
  numero: number;
  estado: Estado;
  modalidad: Modalidad;
  comensal: string;
  telefono: string;
  direccion: Direccion | null;
  nota: string;
  items: ItemPedido[];
  subtotal: number;
  envio: number;
  total: number;
  motivoRechazo: MotivoRechazo | null;
  reembolsoId: string | null;
  boletaFolio: string | null;
  notaCreditoFolio: string | null;
  reparto: {
    proveedor: ProveedorReparto;
    estado: EstadoReparto;
    costo: number | null;
    repartidor: string | null;
    seguimientoUrl: string | null;
    error: string | null;
  } | null;
  historial: { estado: Estado; fecha: string }[];
  creado: string;
}
