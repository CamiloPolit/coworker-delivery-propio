const BASE = "/r/wantan-supremo";

function Marco({ titulo, ruta, className = "" }: { titulo: string; ruta: string; className?: string }) {
  return <iframe title={titulo} src={ruta} className={`h-[80dvh] w-full rounded-lg border border-linea bg-niebla lg:h-full ${className}`} />;
}

export default function Demo() {
  return (
    <main className="grid gap-3 p-3 lg:h-dvh lg:grid-cols-[minmax(320px,2fr)_3fr_3fr] lg:grid-rows-2">
      <Marco titulo="Comensal" ruta={BASE} className="lg:row-span-2" />
      <Marco titulo="Caja" ruta={`${BASE}/caja`} className="lg:col-span-2" />
      <Marco titulo="Cocina" ruta={`${BASE}/cocina`} />
      <Marco titulo="Despachos" ruta={`${BASE}/despachos`} />
    </main>
  );
}
