import path from "node:path";
import QRCode from "qrcode";
import { readFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { parseEnv } from "node:util";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import { defineConfig, type TestProjectConfiguration } from "vitest/config";
import { defaultClientConditions } from "vite";
import tailwindcss from "@tailwindcss/vite";
import { loadPublicEnvironment, parsePublicEnvironment } from "./build/environment.ts";
import { renderPageMetadata } from "./build/page-metadata.ts";
import { appConstants } from "./src/config/app-constants.ts";
import type { AppBuildConfig } from "./src/config/build-config.ts";

const { version } = JSON.parse(
  readFileSync(new URL("./package.json", import.meta.url), "utf8"),
) as { version: string };

const testExclude = ["**/node_modules/**", "**/dist/**"];
const buildTestFile = "build/client-bundle.test.ts";
const testProjects: TestProjectConfiguration[] = [
  {
    extends: true,
    test: {
      name: "unit",
      pool: "vmThreads",
      // Recycle long-lived VM workers without sharing test-file state.
      vmMemoryLimit: "512MB",
      exclude: [...testExclude, buildTestFile],
    },
  },
  {
    extends: true,
    test: {
      name: "build",
      // Rolldown's native plugin bindings reject options from a VM realm.
      pool: "forks",
      environment: "node",
      include: [buildTestFile],
    },
  },
];

// https://vite.dev/config/
export default defineConfig(async ({ mode }) => {
  const buildConfig = await loadAppBuildConfig(mode);
  const { env } = buildConfig;
  return {
    envPrefix: [],
    worker: { format: "es" as const },
    define: { __APP_BUILD_CONFIG__: JSON.stringify(buildConfig) },
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                // Cache the shared framework independently of application edits.
                name: "react-runtime",
                test: /node_modules[\\/](?:react|react-dom|scheduler)[\\/]/,
              },
              {
                // Preserve all editor extensions while caching its state/view core separately.
                name: "codemirror-core",
                test: /node_modules[\\/]@codemirror[\\/](?:state|view)[\\/]/,
              },
            ],
          },
        },
      },
    },
    plugins: [
      {
        name: "app-html-config",
        transformIndexHtml(html: string) {
          return renderPageMetadata(
            html.replace("__THEME_STORAGE_KEY__", JSON.stringify(appConstants.storage.theme)),
            env,
          );
        },
      },
      react(),
      tailwindcss(),
      babel({ presets: [reactCompilerPreset()] }),
    ],
    resolve: {
      // Markdown's entity decoder provides a DOM-free worker export. Keep this
      // condition in development too, where workers share the client resolver.
      conditions: ["worker", ...defaultClientConditions],
      alias: {
        "@": path.resolve(import.meta.dirname, "./src"),
      },
    },
    test: {
      environment: "jsdom",
      globals: false,
      isolate: true,
      // Local full-suite benchmarks favor four workers for consistent throughput.
      maxWorkers: Math.min(availableParallelism(), 4),
      setupFiles: ["./src/testing/setup.ts"],
      exclude: testExclude,
      projects: testProjects,
    },
  };
});

async function loadAppBuildConfig(mode: string): Promise<AppBuildConfig> {
  // Deployment variables must not replace the committed application test fixtures.
  const env =
    mode === "test"
      ? parsePublicEnvironment(
          parseEnv(readFileSync(new URL("./.env.test", import.meta.url), "utf8")),
        )
      : loadPublicEnvironment(mode, import.meta.dirname);
  return {
    version,
    env,
    bitcoinQrCode: env.bitcoinAddress
      ? await QRCode.toDataURL(`bitcoin:${env.bitcoinAddress}`, { width: 256, margin: 4 })
      : "",
  };
}
