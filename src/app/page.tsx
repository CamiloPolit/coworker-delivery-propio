import Link from "next/link";

const BASE = "/r/wantan-supremo";
const PANTALLAS = [
  ["Comensal", BASE, "Elige, paga y sigue su pedido."],
  ["Caja", `${BASE}/caja`, "Acepta o rechaza lo que ya está pagado."],
  ["Cocina", `${BASE}/cocina`, "Prepara y avisa cuando está listo."],
  ["Despachos", `${BASE}/despachos`, "Qué falta por retirar y qué va en camino."],
];

export default function Inicio() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-14">
      <p className="text-6xl font-bold text-jade" lang="zh-Hans">至尊云吞</p>
      <h1 className="mt-4 text-3xl font-bold">Delivery propio para CoWorker</h1>
      <p className="mt-2 text-gris">Un pedido de principio a fin, visto por cada persona que participa.</p>
      <Link href="/demo" className="mt-6 inline-block rounded-md bg-jade px-5 py-3 font-semibold text-white hover:bg-jade-oscuro">
        Ver las cuatro pantallas juntas
      </Link>
      <ul className="mt-10 divide-y divide-linea border-y border-linea">
        {PANTALLAS.map(([nombre, ruta, descripcion]) => (
          <li key={ruta}>
            <Link href={ruta} className="flex flex-wrap items-baseline gap-x-4 py-4 hover:text-jade">
              <span className="w-28 font-semibold">{nombre}</span>
              <span className="text-gris">{descripcion}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
