import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

// Exercise the actual theme values and control classes, including alpha blending.
// JSDOM cannot resolve Tailwind's OKLCH custom properties through computed styles.
type Color = [number, number, number, number];
const css = readFileSync(`${process.cwd()}/src/index.css`, "utf8");
const root = css.match(/:root \{([\s\S]*?)\n\}/)![1];
const dark = css.match(/\.dark \{([\s\S]*?)\n\}/)![1];

function theme(isDark: boolean) {
  const tokens = Object.fromEntries(
    [...`${root}\n${isDark ? dark : ""}`.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(
      ([, name, value]) => [name, value],
    ),
  );
  function value(name: string): string {
    const raw = tokens[name];
    return raw.startsWith("var(") ? value(raw.slice(6, -1)) : raw;
  }
  const color = (name: string, mix?: { with: string; weight: number }) =>
    resolveColor(value, name, mix);
  function utilityColor(name: string, start: string): Color | undefined {
    if (name.startsWith(`${start}[`)) {
      const mix = name
        .slice(start.length)
        .match(/^\[color-mix\(in_oklch,var\(--([\w-]+)\),var\(--([\w-]+)\)_(\d+)%\)\]$/);
      if (!mix) throw new Error(`Unsupported contrast-test color: ${name}`);
      return color(mix[1], { with: mix[2], weight: Number(mix[3]) / 100 });
    }
    if (!name.startsWith(start)) return undefined;
    const match = name.slice(start.length).match(/^([\w-]+)(?:\/(\d+))?$/);
    if (!match || !tokens[match[1]]) return undefined;
    const result = color(match[1]);
    if (match[2]) result[3] *= Number(match[2]) / 100;
    return result;
  }
  function utility(classes: string, property: string, state = ""): Color | undefined {
    let result: Color | undefined;
    // Dark variants override the corresponding base utility regardless of class order.
    for (const prefix of ["", ...(isDark ? ["dark:"] : [])]) {
      const start = `${prefix}${state ? `${state}:` : ""}${property}-`;
      for (const name of classes.split(/\s+/)) {
        result = utilityColor(name, start) ?? result;
      }
    }
    return result;
  }
  return { color, utility, opacity: (name: string) => Number.parseFloat(tokens[name]) / 100 };
}

function over(foreground: Color, background: Color): Color {
  return [
    ...foreground
      .slice(0, 3)
      .map((value, i) => value * foreground[3] + background[i] * (1 - foreground[3])),
    1,
  ] as Color;
}

function luminance(color: Color) {
  return color.slice(0, 3).reduce((sum, channel, index) => {
    const linear = channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    return sum + linear * [0.2126, 0.7152, 0.0722][index];
  }, 0);
}

function contrast(foreground: Color, background: Color) {
  const first = luminance(over(foreground, background));
  const second = luminance(background);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

function classes(markup: string, selector: string) {
  const container = document.createElement("div");
  container.innerHTML = markup;
  return container.querySelector(selector)!.className;
}

for (const isDark of [false, true]) {
  describe(`${isDark ? "dark" : "light"} interactive contrast`, () => {
    registerTabContrastTests(isDark);

    registerButtonContrastTests(isDark);

    registerInputBoundaryContrastTests(isDark);

    registerFocusRingContrastTests(isDark);

    registerSwitchContrastTests(isDark);

    registerSelectionContrastTests(isDark);

    registerLabelContrastTests(isDark);
  });
}

function resolveColor(
  value: (name: string) => string,
  name: string,
  mix?: { with: string; weight: number },
): Color {
  const raw = value(name);
  const match = raw.match(/oklch\(([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+)%)?\)/)!;
  let lightness = Number(match[1]);
  let chroma = Number(match[2]);
  let degrees = Number(match[3]);
  if (mix) {
    const target = value(mix.with).match(/oklch\(([\d.]+) ([\d.]+) ([\d.]+)/)!;
    lightness += (Number(target[1]) - lightness) * mix.weight;
    chroma += (Number(target[2]) - chroma) * mix.weight;
    const hueDelta = ((Number(target[3]) - degrees + 540) % 360) - 180;
    degrees += hueDelta * mix.weight;
  }
  const hue = (degrees * Math.PI) / 180;
  const a = chroma * Math.cos(hue);
  const b = chroma * Math.sin(hue);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const channels = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((channel) => {
    const clipped = Math.max(0, Math.min(1, channel));
    return clipped <= 0.0031308 ? 12.92 * clipped : 1.055 * clipped ** (1 / 2.4) - 0.055;
  });
  return [channels[0], channels[1], channels[2], match[4] ? Number(match[4]) / 100 : 1];
}

const surfaces = ["background", "card", "popover", "muted", "accent"];
function registerTabContrastTests(isDark: boolean) {
  const { color, utility } = theme(isDark);
  it.each(["", "hover", "focus-visible", "data-active"])(
    "tab text meets AA in %s state",
    (state) => {
      const tab = classes(
        renderToStaticMarkup(
          <Tabs value="editor">
            <TabsList variant="line">
              <TabsTrigger value="preview">Preview</TabsTrigger>
            </TabsList>
          </Tabs>,
        ),
        "[data-slot=tabs-trigger]",
      );
      const foreground = utility(tab, "text", state) ?? utility(tab, "text")!;
      for (const surface of surfaces)
        expect(contrast(foreground, color(surface))).toBeGreaterThanOrEqual(4.5);
    },
  );
}

function registerButtonContrastTests(isDark: boolean) {
  const { color, utility } = theme(isDark);
  for (const variant of [
    "default",
    "secondary",
    "ghost",
    "outline",
    "destructive",
    "link",
  ] as const) {
    it.each(["", "hover", "active", "focus-visible", "aria-expanded"])(
      `${variant} button text meets AA in %s state`,
      (state) => {
        const button = classes(
          renderToStaticMarkup(<Button variant={variant}>Action</Button>),
          "button",
        );
        for (const surface of surfaces) {
          const background = over(
            utility(button, "bg", state) ?? utility(button, "bg") ?? color(surface),
            color(surface),
          );
          const foreground =
            utility(button, "text", state) ?? utility(button, "text") ?? color("foreground");
          expect(
            contrast(foreground, background),
            `${variant} ${state} on ${surface}`,
          ).toBeGreaterThanOrEqual(4.5);
        }
      },
    );
  }
}

function registerInputBoundaryContrastTests(isDark: boolean) {
  const { color, utility } = theme(isDark);
  it.each(["", "aria-invalid", "focus-visible"])(
    "input boundaries meet non-text contrast in %s state",
    (state) => {
      const input = classes(renderToStaticMarkup(<Input />), "input");
      for (const surface of surfaces) {
        const background = over(utility(input, "bg") ?? color(surface), color(surface));
        const border = utility(input, "border", state) ?? utility(input, "border")!;
        expect(contrast(border, color(surface))).toBeGreaterThanOrEqual(3);
        expect(contrast(border, background)).toBeGreaterThanOrEqual(3);
      }
    },
  );
}

function registerFocusRingContrastTests(isDark: boolean) {
  const { color, utility } = theme(isDark);
  it.each(["focus-visible", "aria-invalid"])("%s rings meet non-text contrast", (state) => {
    for (const markup of [
      renderToStaticMarkup(<Button>Action</Button>),
      renderToStaticMarkup(<Input />),
    ]) {
      const control = classes(markup, "button,input");
      for (const surface of surfaces)
        expect(contrast(utility(control, "ring", state)!, color(surface))).toBeGreaterThanOrEqual(
          3,
        );
    }
  });
}

function registerSwitchContrastTests(isDark: boolean) {
  const { color, utility } = theme(isDark);
  it("unchecked switch track is distinguishable from its surroundings and thumb", () => {
    const control = classes(renderToStaticMarkup(<Switch />), "[data-slot=switch]");
    for (const surface of surfaces) {
      const track = over(utility(control, "bg", "data-unchecked")!, color(surface));
      expect(contrast(track, color(surface))).toBeGreaterThanOrEqual(3);
      expect(contrast(color(isDark ? "foreground" : "background"), track)).toBeGreaterThanOrEqual(
        3,
      );
    }
  });
}

function registerSelectionContrastTests(isDark: boolean) {
  const { color, opacity } = theme(isDark);
  it.each(["editor-selection-opacity", "editor-selection-focused-opacity"])(
    "%s preserves syntax text contrast, including the active line",
    (token) => {
      const activeLine: Color = [...color("foreground").slice(0, 3), 0.04] as Color;
      const selection: Color = [...color("brand-500").slice(0, 3), opacity(token)] as Color;
      for (const surface of [color("card"), over(activeLine, color("card"))]) {
        expect(
          contrast(color("muted-foreground"), over(selection, surface)),
        ).toBeGreaterThanOrEqual(4.5);
      }
    },
  );
}

function registerLabelContrastTests(isDark: boolean) {
  const { color } = theme(isDark);
  it("muted labels, placeholders and primary links meet text contrast", () => {
    for (const surface of surfaces) {
      for (const foreground of ["muted-foreground", "primary"]) {
        expect(contrast(color(foreground), color(surface))).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
}
