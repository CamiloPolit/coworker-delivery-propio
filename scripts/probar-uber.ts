// Cotiza contra el sandbox real y muestra la respuesta sin convertir, para confirmar
// que Chile está habilitado en la cuenta y en qué unidad viene la tarifa.
import { credencialesUber, UberDirect } from "../src/lib/proveedores/uber-direct.ts";

const credenciales = credencialesUber(process.env);
if (!credenciales) {
  console.error("Faltan credenciales UBER_DIRECT_* en .env.local");
  process.exit(1);
}
try {
  const respuesta = await new UberDirect(credenciales).cotizarCrudo(
    { nombre: "Wantán Supremo", telefono: "+56912345678", direccion: { calle: "Av. Providencia 1234", comuna: "Providencia" } },
    { calle: "Av. Providencia 2000", comuna: "Providencia" },
  );
  console.log(respuesta);
  console.log(`\nCon la configuración actual, el envío sería $${Math.round(respuesta.fee / credenciales.unidadesPorPeso)} ${respuesta.currency.toUpperCase()}.`);
  console.log("Si no parece una tarifa razonable, ajusta UBER_DIRECT_UNIDADES_POR_PESO.");
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
