import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: false,
  // Permite abrir `npm run dev` desde un celular u otro equipo de la misma red.
  allowedDevOrigins: ["127.0.0.1", "192.168.*.*", "10.*.*.*"],
  turbopack: { root: import.meta.dirname },
};

export default config;
