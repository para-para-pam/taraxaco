import path from "node:path";
import QRCode from "qrcode";
import { readFileSync } from "node:fs";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import { defineConfig } from "vitest/config";
import tailwindcss from "@tailwindcss/vite";
import { loadPublicEnvironment } from "./build/environment.ts";
import { appConstants } from "./src/config/app-constants.ts";
import type { AppBuildConfig } from "./src/config/build-config.ts";

const { version } = JSON.parse(
  readFileSync(new URL("./package.json", import.meta.url), "utf8"),
) as { version: string };

// https://vite.dev/config/
export default defineConfig(async ({ mode }) => {
  const env = loadPublicEnvironment(mode, import.meta.dirname);
  const buildConfig: AppBuildConfig = {
    version,
    env,
    bitcoinQrCode: env.bitcoinAddress
      ? await QRCode.toDataURL(`bitcoin:${env.bitcoinAddress}`, { width: 256, margin: 4 })
      : "",
  };
  return {
    envPrefix: [],
    define: { __APP_BUILD_CONFIG__: JSON.stringify(buildConfig) },
    plugins: [
      {
        name: "app-theme-config",
        transformIndexHtml(html: string) {
          return html.replace("__THEME_STORAGE_KEY__", JSON.stringify(appConstants.storage.theme));
        },
      },
      react(),
      tailwindcss(),
      babel({ presets: [reactCompilerPreset()] }),
    ],
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "./src"),
      },
    },
    test: {
      environment: "jsdom",
      globals: false,
      setupFiles: ["./src/testing/setup.ts"],
      exclude: ["**/node_modules/**", "**/dist/**"],
    },
  };
});
