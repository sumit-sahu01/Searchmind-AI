import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig(({ command }) => ({
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: { groups: [{ name: "react-core", test: /react-dom/ }] },
      },
    },
  },
  plugins: [react(), tailwind()],
  server: {
    strictPort: true,
    proxy: {
      "/api":
        "http://127.0.0.1:" +
        (command === "serve"
          ? loadEnv("development", "../server", "PORT").PORT || 5000
          : 5000),
    },
  },
}));
