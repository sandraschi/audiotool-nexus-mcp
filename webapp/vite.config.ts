import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Ports from WEBAPP_PORTS.md - frontend 11224 (10900 collides with teleoperator-mcp)
export default defineConfig({
  plugins: [react()],
  server: {
    host: "0.0.0.0",
    allowedHosts: ['goliath'],
    port: 11224,
    strictPort: true,
  },
  preview: {
    port: 11224,
    strictPort: true,
  },
});
