import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,                  // bind to all interfaces
    port: Number(process.env.VITE_APP_PORT) || 5173,
    strictPort: true,
  },
});
