import { COMUNAS } from "./comunas";

export interface Sugerencia {
  calle: string;
  comuna: string;
  /** `sin_confirmar`: la calle existe, pero el mapa no tiene ese número. */
  numero: "confirmado" | "sin_confirmar" | "falta";
}

interface LugarOsm {
  type?: string;
  name?: string;
  street?: string;
  housenumber?: string;
  district?: string;
  city?: string;
}

// Rectángulo que cubre las comunas con despacho: oeste, sur, este, norte.
const ZONA = "-70.80,-33.55,-70.48,-33.33";
const GENERICAS = new Set(["avenida", "av", "avda", "calle", "pasaje", "de", "del", "la", "las", "los", "el"]);
const PALABRAS_COMUNA = new Set([...Object.keys(COMUNAS).flatMap(palabrasDe), "chile"]);
const MAXIMO_CACHE = 500;
const cache = new Map<string, Sugerencia[]>();

/** Busca direcciones de OpenStreetMap con Photon, un servicio público que no pide clave. */
export async function buscarDirecciones(texto: string): Promise<Sugerencia[]> {
  const consulta = texto.trim().slice(0, 120).replace(/^av(da)?\.?\s+/i, "Avenida ");
  if (consulta.length < 4) return [];
  const llave = palabrasDe(consulta).join(" ");
  const guardadas = cache.get(llave);
  if (guardadas) return guardadas;

  let sugerencias = filtrarLugares(consulta, await consultarPhoton(consulta));
  const { numero, sinNumero } = separarNumero(consulta);
  if (!sugerencias.length && numero) {
    // El mapa no tiene ese número: al menos se confirma que la calle existe.
    sugerencias = filtrarLugares(consulta, await consultarPhoton(sinNumero));
  }
  if (cache.size >= MAXIMO_CACHE) cache.clear();
  cache.set(llave, sugerencias);
  return sugerencias;
}

async function consultarPhoton(consulta: string): Promise<LugarOsm[]> {
  const url = new URL("https://photon.komoot.io/api/");
  url.search = new URLSearchParams([
    ["q", consulta], ["limit", "20"], ["bbox", ZONA], ["layer", "house"], ["layer", "street"],
  ]).toString();
  const respuesta = await fetch(url, {
    headers: { "User-Agent": "coworker-delivery-prototipo" },
    signal: AbortSignal.timeout(5_000),
  });
  if (!respuesta.ok) throw new Error(`Photon respondió ${respuesta.status}`);
  const { features } = (await respuesta.json()) as { features: { properties: LugarOsm }[] };
  return features.map((f) => f.properties);
}

export function filtrarLugares(consulta: string, lugares: LugarOsm[]): Sugerencia[] {
  const { numero, sinNumero } = separarNumero(consulta);
  const buscadas = palabrasDe(sinNumero).filter((p) => !GENERICAS.has(p));
  const unicas = new Map<string, Sugerencia>();

  for (const lugar of lugares) {
    const calle = lugar.type === "street" ? lugar.name : lugar.street;
    const comuna = comunaDe(lugar);
    if (!calle || !comuna) continue;

    const enCalle = palabrasDe(calle);
    const enComuna = palabrasDe(comuna);
    const coincide = (donde: string[]) => (buscada: string) => donde.some((p) => p.startsWith(buscada));
    if (!buscadas.some(coincide(enCalle)) || !buscadas.every(coincide([...enCalle, ...enComuna]))) continue;

    const exacto = numero && lugar.type !== "street" && lugar.housenumber?.match(/^\d+/)?.[0] === numero;
    const sugerencia: Sugerencia = exacto
      ? { calle: `${calle} ${lugar.housenumber}`, comuna, numero: "confirmado" }
      : { calle: numero ? `${calle} ${numero}` : calle, comuna, numero: numero ? "sin_confirmar" : "falta" };
    const llave = `${sugerencia.calle}|${comuna}`;
    if (exacto || !unicas.has(llave)) unicas.set(llave, sugerencia);
  }

  const todas = [...unicas.values()];
  const confirmadas = todas.filter((s) => s.numero === "confirmado");
  return (confirmadas.length ? confirmadas : todas).slice(0, 5);
}

/** La comuna de despacho del lugar, o `null` si queda fuera de la zona. */
function comunaDe({ district, city }: LugarOsm): string | null {
  // OSM suele decir "Santiago" como ciudad para cualquier comuna; la real viene en el distrito.
  const comuna = city && city !== "Santiago" ? city : (district ?? city);
  return comuna && Object.hasOwn(COMUNAS, comuna) ? comuna : null;
}

/** Separa el número de casa sin confundirlo con calles como "10 de Julio". */
function separarNumero(consulta: string): { numero: string | null; sinNumero: string } {
  const partes = consulta.trim().split(/[\s,]+/);
  let fin = partes.length;
  while (fin > 1 && palabrasDe(partes[fin - 1]).every((p) => PALABRAS_COMUNA.has(p))) fin--;
  if (fin < 2 || !/^\d+$/.test(partes[fin - 1])) return { numero: null, sinNumero: partes.join(" ") };
  return { numero: partes[fin - 1], sinNumero: partes.toSpliced(fin - 1, 1).join(" ") };
}

function palabrasDe(texto: string): string[] {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
}
