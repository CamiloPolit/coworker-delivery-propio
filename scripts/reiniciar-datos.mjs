import { rmSync } from "node:fs";

rmSync("data", { recursive: true, force: true });
console.log("Datos borrados. Se vuelven a crear al iniciar la app (reinicia `npm run dev`).");
