"use client";

import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { COMUNAS } from "@/lib/comunas";
import type { Sugerencia } from "@/lib/direcciones";
import { pedir } from "./api";
import { useIdioma } from "./idioma";

const ESPERA_MS = 350;

export interface Ubicacion {
  calle: string;
  /** Vacía mientras no se elija una sugerencia o se indique a mano. */
  comuna: string;
}

export function BuscadorDireccion({ ubicacion, alCambiar }: { ubicacion: Ubicacion; alCambiar: (u: Ubicacion) => void }) {
  const { t } = useIdioma();
  const [aMano, setAMano] = useState(false);

  function cambiarModo(manual: boolean) {
    setAMano(manual);
    alCambiar({ calle: ubicacion.calle, comuna: "" });
  }

  if (aMano)
    return (
      <div className="space-y-3">
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">{t("calle")}</span>
          <input required maxLength={120} autoComplete="address-line1" value={ubicacion.calle} onChange={(e) => alCambiar({ ...ubicacion, calle: e.target.value })} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">{t("comuna")}</span>
          <select required value={ubicacion.comuna} onChange={(e) => alCambiar({ ...ubicacion, comuna: e.target.value })}>
            <option value="" disabled>{t("eligeComuna")}</option>
            {Object.keys(COMUNAS).map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <Enlace onClick={() => cambiarModo(false)}>{t("buscarDireccion")}</Enlace>
      </div>
    );

  if (ubicacion.comuna)
    return (
      <div>
        <p className="mb-1 text-sm font-semibold">{t("direccion")}</p>
        <div className="flex items-center justify-between gap-3 rounded-md border border-jade bg-jade/10 px-3 py-2">
          <p>
            <span className="font-semibold">{ubicacion.calle}</span>
            <span className="block text-sm">{ubicacion.comuna}</span>
          </p>
          <Enlace onClick={() => cambiarModo(false)}>{t("cambiar")}</Enlace>
        </div>
      </div>
    );

  return (
    <div className="space-y-1">
      <Buscador calle={ubicacion.calle} alCambiar={alCambiar} />
      <p className="text-sm text-gris">{t("zonaDespacho")}: {Object.keys(COMUNAS).join(", ")}.</p>
      <Enlace onClick={() => cambiarModo(true)}>{t("escribirAMano")}</Enlace>
    </div>
  );
}

function Enlace(props: { onClick: () => void; children: string }) {
  return <button type="button" className="min-h-11 shrink-0 cursor-pointer text-jade underline" {...props} />;
}

function Buscador({ calle, alCambiar }: { calle: string; alCambiar: (u: Ubicacion) => void }) {
  const { t } = useIdioma();
  const id = useId();
  const [consulta, setConsulta] = useState<string | null>(null);
  const [resultado, setResultado] = useState<{ sugerencias: Sugerencia[]; fallo: boolean } | null>(null);
  const [activa, setActiva] = useState(-1);
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    if (!consulta) return;
    let vigente = true;
    const espera = setTimeout(async () => {
      let nuevo = { sugerencias: [] as Sugerencia[], fallo: false };
      try {
        nuevo.sugerencias = await pedir<Sugerencia[]>(`/api/direcciones?q=${encodeURIComponent(consulta)}`);
      } catch {
        nuevo = { sugerencias: [], fallo: true };
      }
      if (vigente) setResultado(nuevo);
    }, ESPERA_MS);
    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, [consulta]);

  function buscar(texto: string) {
    alCambiar({ calle: texto, comuna: "" });
    setConsulta(texto.trim().length >= 4 ? texto : null);
    setResultado(null);
    setActiva(-1);
    setAbierto(true);
  }

  function elegir({ calle: elegida, comuna, numero }: Sugerencia) {
    // Si falta el número, la calle queda escrita para agregarlo y seguir buscando.
    if (numero === "falta") buscar(`${elegida} `);
    else alCambiar({ calle: elegida, comuna });
  }

  const opciones = resultado?.sugerencias ?? [];
  const visible = abierto && resultado !== null;

  function teclado(e: KeyboardEvent) {
    if (e.key === "Escape") return setAbierto(false);
    if (!visible || !opciones.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const paso = e.key === "ArrowDown" ? 1 : -1;
      setActiva((a) => (a < 0 && paso < 0 ? opciones.length - 1 : (a + paso + opciones.length) % opciones.length));
    } else if (e.key === "Enter" && activa >= 0) {
      e.preventDefault();
      elegir(opciones[activa]);
    }
  }

  return (
    <div className="relative" onBlur={() => setAbierto(false)}>
      <label htmlFor={`${id}-calle`} className="mb-1 block text-sm font-semibold">{t("calle")}</label>
      <input
        id={`${id}-calle`}
        required
        maxLength={120}
        autoComplete="off"
        placeholder="Irarrázaval 2401"
        role="combobox"
        aria-expanded={visible && opciones.length > 0}
        aria-controls={`${id}-lista`}
        aria-autocomplete="list"
        aria-activedescendant={activa >= 0 ? `${id}-${activa}` : undefined}
        value={calle}
        onChange={(e) => buscar(e.target.value)}
        onFocus={() => setAbierto(true)}
        onKeyDown={teclado}
      />
      {visible && (
        <div className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-md border border-linea bg-white shadow-lg">
          <ul id={`${id}-lista`} role="listbox" aria-label={t("calle")}>
            {opciones.map((s, i) => (
              <li
                key={`${s.calle}|${s.comuna}`}
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === activa}
                // Evita que el campo pierda el foco antes de registrar el clic.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => elegir(s)}
                className="cursor-pointer px-3 py-3 hover:bg-niebla aria-selected:bg-niebla"
              >
                <span className="font-semibold">{s.calle}</span>, {s.comuna}
                {s.numero !== "confirmado" && (
                  <span className="block text-sm text-gris">{t(s.numero === "falta" ? "faltaNumero" : "numeroSinConfirmar")}</span>
                )}
              </li>
            ))}
          </ul>
          {!opciones.length && <p role="status" className="px-3 py-3 text-sm">{t(resultado.fallo ? "buscadorCaido" : "sinSugerencias")}</p>}
          <p className="border-t border-linea px-3 py-1 text-xs text-gris">© OpenStreetMap</p>
        </div>
      )}
    </div>
  );
}
