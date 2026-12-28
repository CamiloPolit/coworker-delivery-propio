export type CodigoError =
  | "no_encontrado"
  | "datos_invalidos"
  | "carrito_vacio"
  | "telefono_invalido"
  | "cotizacion_vencida"
  | "despacho_no_disponible"
  | "sin_repartidores"
  | "transicion_invalida"
  | "monto_no_coincide"
  | "firma_invalida";

const HTTP: Partial<Record<CodigoError, number>> = {
  no_encontrado: 404,
  transicion_invalida: 409,
  cotizacion_vencida: 409,
  despacho_no_disponible: 502,
  sin_repartidores: 503,
  firma_invalida: 401,
};

export class ErrorNegocio extends Error {
  readonly codigo: CodigoError;
  readonly http: number;

  constructor(codigo: CodigoError, detalle?: string) {
    super(detalle ?? codigo);
    this.codigo = codigo;
    this.http = HTTP[codigo] ?? 400;
  }
}
