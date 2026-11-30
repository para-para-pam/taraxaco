import { readFileSync } from "node:fs";
import { transformSync } from "@babel/core";
import { expect, it } from "vitest";

it("avoids incompatible APIs, render-time refs, and synchronous effect state updates", () => {
  const diagnostics: string[] = [];
  transformSync(readFileSync("src/features/preview/components/pdf-document-preview.tsx", "utf8"), {
    filename: "pdf-document-preview.tsx",
    configFile: false,
    babelrc: false,
    parserOpts: { plugins: ["typescript", "jsx"] },
    plugins: [
      [
        "babel-plugin-react-compiler",
        {
          environment: { validateNoSetStateInEffects: true },
          logger: {
            logEvent(
              _filename: string,
              event: { kind: string; detail?: { options: { category: string } } },
            ) {
              if (
                event.kind === "CompileError" &&
                event.detail &&
                ["IncompatibleLibrary", "Refs", "EffectSetState"].includes(
                  event.detail.options.category,
                )
              ) {
                diagnostics.push(event.detail.options.category);
              }
            },
          },
        },
      ],
    ],
  });
  expect(diagnostics).toEqual([]);
});
