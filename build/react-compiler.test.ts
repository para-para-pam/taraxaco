// @vitest-environment node
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { transformSync } from "@babel/core";
import reactCompiler, { type LoggerEvent } from "babel-plugin-react-compiler";

it.each([
  ["src/app/hooks/use-desktop-settings.tsx", "useDesktopSettings"],
  ["src/features/editor/hooks/use-markdown-import.ts", "useMarkdownImport"],
  ["src/features/preview/components/mobile-settings-drawer.tsx", "MobileSettingsDrawer"],
  ["src/features/preview/components/pdf-page-canvas.tsx", "PdfPageCanvas"],
  ["src/features/preview/hooks/use-throttled-value.ts", "useThrottledValue"],
  ["src/features/preview/hooks/use-preview-zoom.ts", "usePreviewZoom"],
  ["src/features/editor/components/markdown-source-editor.tsx", "MarkdownSourceEditor"],
])("allows React Compiler to optimize %s", (file, name) => {
  const events: LoggerEvent[] = [];
  transformSync(readFileSync(file, "utf8"), {
    filename: file,
    configFile: false,
    babelrc: false,
    parserOpts: { plugins: ["typescript", "jsx"] },
    plugins: [
      [
        reactCompiler,
        {
          target: "19",
          logger: {
            logEvent: (_filename: string | null, event: LoggerEvent) => events.push(event),
          },
        },
      ],
    ],
  });
  expect(events.filter((event) => event.kind === "CompileError")).toEqual([]);
  expect(events).toContainEqual(expect.objectContaining({ kind: "CompileSuccess", fnName: name }));
});
