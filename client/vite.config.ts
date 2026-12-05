import vue from "@vitejs/plugin-vue";
import ui from "@nuxt/ui/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    vue(),
    // Nuxt UI is for the control page only. Its stylesheet is imported there,
    // so the on-air graphics never load Tailwind's reset.
    ui({
      colorMode: false,
      ui: {
        colors: { primary: "amber", secondary: "sky", neutral: "slate" },
      },
      // Bundle the icons the app uses, so a show never waits on the Iconify API.
      icon: { clientBundle: { scan: true } },
    }),
  ],
  resolve: {
    alias: { "@": new URL("./src", import.meta.url).pathname },
  },
  test: {
    include: ["src/**/*.test.ts"],
  },
});
