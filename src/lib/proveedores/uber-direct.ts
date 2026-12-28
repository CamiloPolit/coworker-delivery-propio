import { COMUNAS } from "../comunas.ts";
import { ErrorNegocio } from "../errores.ts";
import type { Cotizacion, Direccion, EstadoReparto } from "../tipos";
import type { EstadoExterno, Punto, Reparto, SolicitudReparto } from "./tipos";

const URL_TOKEN = "https://auth.uber.com/oauth/v2/token";
const URL_API = "https://api.uber.com/v1/customers";

const ESTADOS: Record<string, EstadoReparto> = {
  pending: "buscando",
  pickup: "hacia_restaurante",
  pickup_complete: "retirado",
  dropoff: "retirado",
  delivered: "entregado",
  canceled: "cancelado",
  returned: "cancelado",
};

export interface CredencialesUber {
  customerId: string;
  clientId: string;
  clientSecret: string;
  unidadesPorPeso: number;
}

export function credencialesUber(env: Record<string, string | undefined>): CredencialesUber | null {
  const customerId = env.UBER_DIRECT_CUSTOMER_ID;
  const clientId = env.UBER_DIRECT_CLIENT_ID;
  const clientSecret = env.UBER_DIRECT_CLIENT_SECRET;
  if (!customerId || !clientId || !clientSecret) return null;
  return { customerId, clientId, clientSecret, unidadesPorPeso: Number(env.UBER_DIRECT_UNIDADES_POR_PESO) || 100 };
}

interface RespuestaCotizacion {
  id: string;
  fee: number;
  currency: string;
  expires: string;
}

interface RespuestaReparto {
  id: string;
  status: string;
  tracking_url?: string;
  courier?: { name?: string } | null;
}

/** Cliente de Uber Direct en modo de prueba: Robo Courier completa cada reparto solo. */
export class UberDirect implements Reparto {
  readonly nombre = "uber" as const;
  private token: { valor: string; expira: number } | null = null;
  private readonly credenciales: CredencialesUber;

  constructor(credenciales: CredencialesUber) {
    this.credenciales = credenciales;
  }

  async cotizar(origen: Punto, destino: Direccion): Promise<Cotizacion> {
    const r = await this.cotizarCrudo(origen, destino);
    // Sumar una tarifa en otra moneda a un total en pesos cobraría cualquier cosa.
    if (r.currency.toUpperCase() !== "CLP") throw new Error(`Uber cotizó en ${r.currency}, se esperaba CLP`);
    return {
      id: r.id,
      proveedor: "uber",
      monto: Math.round(r.fee / this.credenciales.unidadesPorPeso),
      expira: r.expires,
    };
  }

  cotizarCrudo(origen: Punto, destino: Direccion): Promise<RespuestaCotizacion> {
    return this.pedir("POST", "/delivery_quotes", {
      pickup_address: direccionUber(origen.direccion),
      dropoff_address: direccionUber(destino),
    });
  }

  async solicitar(s: SolicitudReparto): Promise<EstadoExterno> {
    const r = await this.pedir<RespuestaReparto>("POST", "/deliveries", {
      quote_id: s.cotizacionId,
      idempotency_key: s.claveIdempotencia,
      external_id: s.referencia,
      pickup_name: s.origen.nombre,
      pickup_phone_number: s.origen.telefono,
      pickup_address: direccionUber(s.origen.direccion),
      dropoff_name: s.destino.nombre,
      dropoff_phone_number: s.destino.telefono,
      dropoff_address: direccionUber(s.destino.direccion),
      manifest_items: s.items.map((i) => ({ name: i.nombre, quantity: i.cantidad })),
      manifest_total_value: s.valor * this.credenciales.unidadesPorPeso,
      test_specifications: { robo_courier_specification: { mode: "auto" } },
    });
    return aEstadoExterno(r);
  }

  async consultar(id: string): Promise<EstadoExterno> {
    return aEstadoExterno(await this.pedir<RespuestaReparto>("GET", `/deliveries/${encodeURIComponent(id)}`));
  }

  private async pedir<T>(metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
    const respuesta = await fetch(`${URL_API}/${this.credenciales.customerId}${ruta}`, {
      method: metodo,
      headers: { Authorization: `Bearer ${await this.obtenerToken()}`, "Content-Type": "application/json" },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
      signal: AbortSignal.timeout(10_000),
    });
    if (respuesta.status === 401) this.token = null;
    if (!respuesta.ok) {
      const detalle = `Uber Direct ${respuesta.status}: ${await detalleError(respuesta)}`;
      // Es pasajero y no culpa de la dirección, así que el comensal merece otro mensaje.
      if (detalle.includes("address_undeliverable_limited_couriers")) throw new ErrorNegocio("sin_repartidores", detalle);
      throw new Error(detalle);
    }
    return respuesta.json() as Promise<T>;
  }

  private async obtenerToken(): Promise<string> {
    if (this.token && this.token.expira > Date.now()) return this.token.valor;
    const respuesta = await fetch(URL_TOKEN, {
      method: "POST",
      body: new URLSearchParams({
        client_id: this.credenciales.clientId,
        client_secret: this.credenciales.clientSecret,
        grant_type: "client_credentials",
        scope: "eats.deliveries",
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!respuesta.ok) throw new Error(`Uber no entregó token (${respuesta.status}): ${await detalleError(respuesta)}`);
    const { access_token, expires_in } = (await respuesta.json()) as { access_token: string; expires_in: number };
    this.token = { valor: access_token, expira: Date.now() + (expires_in - 60) * 1000 };
    return access_token;
  }
}

/** Uber espera la dirección como JSON dentro de un string. */
function direccionUber(d: Direccion): string {
  return JSON.stringify({
    street_address: d.detalle ? [d.calle, d.detalle] : [d.calle],
    city: d.comuna,
    state: "Región Metropolitana",
    zip_code: COMUNAS[d.comuna] ?? "",
    country: "CL",
  });
}

function aEstadoExterno(r: RespuestaReparto): EstadoExterno {
  return {
    id: r.id,
    estado: ESTADOS[r.status] ?? "buscando",
    repartidor: r.courier?.name ?? null,
    seguimientoUrl: r.tracking_url ?? null,
  };
}

async function detalleError(respuesta: Response): Promise<string> {
  const texto = await respuesta.text();
  try {
    const { code, message, error, error_description } = JSON.parse(texto);
    return [code ?? error, message ?? error_description].filter(Boolean).join(" · ") || texto.slice(0, 300);
  } catch {
    return texto.slice(0, 300);
  }
}
