import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { sembrar } from "./datos-prueba";

const ESQUEMA = `
CREATE TABLE IF NOT EXISTS restaurantes (
  id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  nombre TEXT NOT NULL,
  nombre_zh TEXT NOT NULL,
  telefono TEXT NOT NULL,
  direccion TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS productos (
  id INTEGER PRIMARY KEY,
  restaurante_id INTEGER NOT NULL REFERENCES restaurantes(id),
  categoria TEXT NOT NULL,
  categoria_zh TEXT NOT NULL,
  nombre TEXT NOT NULL,
  nombre_zh TEXT NOT NULL,
  descripcion TEXT NOT NULL,
  descripcion_zh TEXT NOT NULL,
  precio INTEGER NOT NULL CHECK (precio > 0)
);
CREATE TABLE IF NOT EXISTS cotizaciones (
  id TEXT PRIMARY KEY,
  restaurante_id INTEGER NOT NULL REFERENCES restaurantes(id),
  proveedor TEXT NOT NULL,
  direccion TEXT NOT NULL,
  monto INTEGER NOT NULL,
  expira TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS pedidos (
  id TEXT PRIMARY KEY,
  restaurante_id INTEGER NOT NULL REFERENCES restaurantes(id),
  numero INTEGER NOT NULL,
  estado TEXT NOT NULL,
  modalidad TEXT NOT NULL CHECK (modalidad IN ('despacho', 'retiro')),
  comensal TEXT NOT NULL,
  telefono TEXT NOT NULL,
  direccion TEXT,
  nota TEXT NOT NULL DEFAULT '',
  subtotal INTEGER NOT NULL,
  envio INTEGER NOT NULL,
  total INTEGER NOT NULL,
  motivo_rechazo TEXT,
  pago_id TEXT,
  reembolso_id TEXT,
  boleta_folio TEXT,
  nota_credito_folio TEXT,
  reparto_proveedor TEXT,
  reparto_id TEXT,
  reparto_estado TEXT,
  reparto_costo INTEGER,
  reparto_repartidor TEXT,
  reparto_url TEXT,
  reparto_error TEXT,
  reparto_intento INTEGER NOT NULL DEFAULT 0,
  reparto_consultado INTEGER NOT NULL DEFAULT 0,
  creado TEXT NOT NULL,
  UNIQUE (restaurante_id, numero)
);
CREATE INDEX IF NOT EXISTS pedidos_por_estado ON pedidos (restaurante_id, estado);
CREATE TABLE IF NOT EXISTS pedido_items (
  pedido_id TEXT NOT NULL REFERENCES pedidos(id),
  producto_id INTEGER NOT NULL REFERENCES productos(id),
  nombre TEXT NOT NULL,
  nombre_zh TEXT NOT NULL,
  precio INTEGER NOT NULL,
  cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  PRIMARY KEY (pedido_id, producto_id)
);
CREATE TABLE IF NOT EXISTS pedido_historial (
  id INTEGER PRIMARY KEY,
  pedido_id TEXT NOT NULL REFERENCES pedidos(id),
  estado TEXT NOT NULL,
  fecha TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS avisos_pago (
  id TEXT PRIMARY KEY,
  pedido_id TEXT NOT NULL REFERENCES pedidos(id),
  recibido TEXT NOT NULL
);
`;

export function abrirDb(ruta: string): DatabaseSync {
  if (ruta !== ":memory:") mkdirSync(dirname(ruta), { recursive: true });
  const db = new DatabaseSync(ruta);
  db.exec("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 3000;");
  db.exec(ESQUEMA);
  transaccion(db, () => sembrar(db));
  return db;
}

export function transaccion<T>(db: DatabaseSync, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const resultado = fn();
    db.exec("COMMIT");
    return resultado;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
