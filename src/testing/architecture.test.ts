import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { transformSync, type PluginObject } from "@babel/core";
import { describe, expect, it } from "vitest";

const sourceRoot = path.resolve(import.meta.dirname, "..");

function importsIn(source: string): string[] {
  const imports: string[] = [];
  transformSync(source, {
    configFile: false,
    babelrc: false,
    parserOpts: { plugins: ["typescript", "jsx"] },
    plugins: [
      (): PluginObject => ({
        visitor: {
          ImportDeclaration({ node }) {
            imports.push(node.source.value);
          },
          ExportNamedDeclaration({ node }) {
            if (node.source) imports.push(node.source.value);
          },
          ExportAllDeclaration({ node }) {
            imports.push(node.source.value);
          },
          ImportExpression({ node }) {
            if (node.source.type === "StringLiteral") {
              imports.push(node.source.value);
            }
          },
        },
      }),
    ],
  });
  return imports;
}

function resolveLocalImport(from: string, specifier: string): string | null {
  if (specifier.startsWith("@/")) return path.resolve(sourceRoot, specifier.slice(2));
  if (specifier.startsWith(".")) return path.resolve(sourceRoot, path.dirname(from), specifier);
  return null;
}

function engineViolation(from: string, to: string): boolean {
  if (!/^lib\/(?:markdown|pdf)\//.test(from)) return false;
  if (/^(react(?:-dom)?(?:\/|$)|zustand(?:\/|$))/.test(to)) return true;
  return ["app", "features", "stores", "hooks", "components"].includes(to.split("/")[0]);
}

function layerViolation(from: string, to: string): boolean {
  const [fromLayer, fromFeature] = from.split("/");
  const [toLayer, toFeature] = to.split("/");
  if (fromLayer === "features") {
    return toLayer === "app" || (toLayer === "features" && fromFeature !== toFeature);
  }
  if (["components", "config", "hooks", "lib", "stores", "types", "utils"].includes(fromLayer)) {
    return toLayer === "app" || toLayer === "features";
  }
  return false;
}

function violation(from: string, specifier: string): boolean {
  const target = resolveLocalImport(from, specifier);
  const to = target ? path.relative(sourceRoot, target).split(path.sep).join("/") : specifier;
  if (engineViolation(from, to)) return true;
  if (!target) return false;
  if (to.split("/")[0] === "testing" || /\.(?:test|spec)\.[cm]?[jt]sx?$/.test(to)) return true;
  return layerViolation(from, to);
}

describe("architecture boundaries", () => {
  it.each([
    ["features/editor/components/editor.tsx", "@/features/preview/components/preview", true],
    ["features/editor/components/editor.tsx", "../../preview/components/preview", true],
    ["features/editor/hooks/import.ts", "@/app/app", true],
    ["lib/document/paper.ts", "../../app/app", true],
    ["stores/document-store.ts", "@/features/editor/components/editor", true],
    ["lib/pdf/render.ts", "react", true],
    ["lib/markdown/parse.ts", "@/stores/document-store", true],
    ["lib/pdf/render.ts", "@/hooks/use-app-theme", true],
    ["features/editor/components/editor.tsx", "@/testing/setup", true],
    ["app/app.tsx", "@/features/editor/components/editor", false],
    ["features/preview/components/preview.tsx", "../hooks/use-preview-zoom", false],
    ["features/editor/components/editor.tsx", "@/stores/document-store", false],
    ["lib/pdf/render.ts", "@/lib/markdown/parse-markdown", false],
    ["config/app-constants.ts", "../types/document.ts", false],
  ])("checks %s → %s", (from, to, rejected) => {
    expect(violation(from, to)).toBe(rejected);
  });

  it(
    "inspects imports, re-exports and literal dynamic imports, including types",
    testInspectsImportsReExportsAndLiteralDynamicImportsIncludingTypes,
  );

  it(
    "keeps production modules within their dependency boundaries",
    testKeepsProductionModulesWithinTheirDependencyBoundaries,
  );
});

function testInspectsImportsReExportsAndLiteralDynamicImportsIncludingTypes() {
  expect(
    importsIn(`
      import type { DocumentStyles } from '@/types/document';
      export { Preview } from '@/features/preview/components/preview';
      export * from '../app/app';
      const editor = import('./editor');
    `),
  ).toEqual([
    "@/types/document",
    "@/features/preview/components/preview",
    "../app/app",
    "./editor",
  ]);
}

function testKeepsProductionModulesWithinTheirDependencyBoundaries() {
  const failures: string[] = [];
  for (const entry of readdirSync(sourceRoot, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !/\.[jt]sx?$/.test(entry.name)) continue;
    const absolute = path.join(entry.parentPath, entry.name);
    const file = path.relative(sourceRoot, absolute).split(path.sep).join("/");
    if (
      /^(?:testing|test)\//.test(file) ||
      /\.(?:test|spec)\.[jt]sx?$/.test(file) ||
      file.endsWith(".d.ts")
    )
      continue;
    for (const dependency of importsIn(readFileSync(absolute, "utf8"))) {
      if (violation(file, dependency)) failures.push(`${file} → ${dependency}`);
    }
  }
  expect(failures).toEqual([]);
}
