import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// 방송 영상 분석 시스템 프론트엔드 — Vite + React
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    open: true,
    proxy: {
      "/api": { target: "http://localhost:3001", changeOrigin: true },
      "/events": { target: "http://localhost:3001", changeOrigin: true, ws: false },
    },
  },
});
