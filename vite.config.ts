import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules")) {
            if (id.includes("firebase") || id.includes("@firebase")) {
              return "vendor-firebase";
            }
            if (id.includes("katex")) {
              return "vendor-katex";
            }
            if (id.includes("lucide-react")) {
              return "vendor-icons";
            }
            if (id.includes("react-dom") || id.includes("/react/")) {
              return "vendor-react";
            }
          }
          if (
            id.includes("figural-engine") ||
            id.includes("figural-gen-") ||
            id.includes("figural-svg") ||
            id.includes("figural-utils")
          ) {
            return "engine-figural";
          }
        },
      },
    },
  },
});
