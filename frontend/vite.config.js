import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The dev server proxies /api and /uploads to the backend, so the browser
// talks to a single origin (no CORS issues during development).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": { target: process.env.VITE_BACKEND_URL || "http://localhost:5000", changeOrigin: true },
      "/uploads": { target: process.env.VITE_BACKEND_URL || "http://localhost:5000", changeOrigin: true },
    },
  },
});
