import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Testy jednostkowe czystych modułów z src/lib (bez komponentów Astro), w zwykłym Node.
// Bez getViteConfig z astro/config: wciąga środowisko workerd adaptera Cloudflare, którego testy nie potrzebują.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
