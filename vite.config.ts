import { defineConfig } from "vite";

export default defineConfig(({ mode }) => ({
  base: mode === "github-pages" ? "/Cyclocross_platformer_game/" : "/",
}));
