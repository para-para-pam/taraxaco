import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadPublicEnvironment, parsePublicEnvironment } from "./environment.ts";

const valid = {
  VITE_APP_DISPLAY_NAME: "Taraxaco",
  VITE_COPYRIGHT_OWNER: "Para Para Pam",
  VITE_PREVIEW_UPDATE_INTERVAL_MS: "400",
  VITE_CONTACT_EMAIL: "contact@example.com",
  VITE_GITHUB_URL: "https://github.com/example/project",
};

afterEach(() => vi.unstubAllEnvs());

describe("public environment validation", () => {
  it(
    "normalizes the public site URL and supplies the existing deployment by default",
    testNormalizesThePublicSiteURLAndSuppliesTheExistingDeploymentByDefault,
  );

  registerRejectsAnInvalidWebsiteOriginJTests();

  it(
    "trims and selects only the declared public values",
    testTrimsAndSelectsOnlyTheDeclaredPublicValues,
  );

  registerRejectsMissingOrInvalidEmailJTests();

  registerRejectsMissingOrUnsafeURLJTests();

  registerRequiresNonemptySTests();

  registerRejectsInvalidPreviewIntervalJTests();

  registerAcceptsPreviewIntervalBoundarySMsTests();

  it(
    "reports all invalid names without echoing supplied values",
    testReportsAllInvalidNamesWithoutEchoingSuppliedValues,
  );

  registerExplainsTheFailedIntervalConstraintForJTests();

  it(
    "loads the selected mode and gives shell values priority",
    testLoadsTheSelectedModeAndGivesShellValuesPriority,
  );
});

it("loads the public Bitcoin receiving address and trims surrounding whitespace", () => {
  expect(
    parsePublicEnvironment({
      ...valid,
      VITE_BITCOIN_ADDRESS: " bc1q3lvr3rm5y5wf5n26pam0ywpzxzx50r2snspqju ",
    }),
  ).toHaveProperty("bitcoinAddress", "bc1q3lvr3rm5y5wf5n26pam0ywpzxzx50r2snspqju");
});

function testNormalizesThePublicSiteURLAndSuppliesTheExistingDeploymentByDefault() {
  expect(parsePublicEnvironment(valid)).toHaveProperty("siteUrl", "https://taraxaco.pages.dev/");
  expect(
    parsePublicEnvironment({ ...valid, VITE_SITE_URL: " https://example.com " }),
  ).toHaveProperty("siteUrl", "https://example.com/");
}

function testTrimsAndSelectsOnlyTheDeclaredPublicValues() {
  expect(
    parsePublicEnvironment({
      ...valid,
      VITE_APP_DISPLAY_NAME: " Custom display name ",
      VITE_COPYRIGHT_OWNER: " Custom owner ",
      VITE_PREVIEW_UPDATE_INTERVAL_MS: " 750 ",
      VITE_CONTACT_EMAIL: " contact@example.com ",
      VITE_GITHUB_URL: " https://github.com/example/project ",
      PRIVATE_KEY: "never expose this",
      VITE_UNRELATED: "also omit this",
    }),
  ).toEqual({
    appDisplayName: "Custom display name",
    copyrightOwner: "Custom owner",
    siteUrl: "https://taraxaco.pages.dev/",
    previewUpdateIntervalMs: 750,
    contactEmail: valid.VITE_CONTACT_EMAIL,
    githubUrl: valid.VITE_GITHUB_URL,
    bitcoinAddress: "",
  });
}

function testReportsAllInvalidNamesWithoutEchoingSuppliedValues() {
  expect(() =>
    parsePublicEnvironment({
      VITE_CONTACT_EMAIL: "invalid-private-value",
      VITE_GITHUB_URL: "invalid-private-url",
    }),
  ).toThrow(/VITE_CONTACT_EMAIL[\s\S]*VITE_GITHUB_URL/);
  try {
    parsePublicEnvironment({
      VITE_CONTACT_EMAIL: "invalid-private-value",
      VITE_GITHUB_URL: "invalid-private-url",
    });
  } catch (error) {
    expect(String(error)).not.toContain("invalid-private");
  }
}

function testLoadsTheSelectedModeAndGivesShellValuesPriority() {
  const directory = mkdtempSync(path.join(tmpdir(), "taraxaco-env-"));
  for (const name of PUBLIC_ENV_NAMES) vi.stubEnv(name, undefined);
  try {
    writeFileSync(
      path.join(directory, ".env"),
      "VITE_CONTACT_EMAIL=base@example.com\nVITE_GITHUB_URL=https://example.com/base\nVITE_APP_DISPLAY_NAME=Base app\nVITE_COPYRIGHT_OWNER=Base owner\nVITE_PREVIEW_UPDATE_INTERVAL_MS=400\n",
    );
    writeFileSync(
      path.join(directory, ".env.production"),
      "VITE_CONTACT_EMAIL=production@example.com\nVITE_PREVIEW_UPDATE_INTERVAL_MS=800\n",
    );
    expect(loadPublicEnvironment("production", directory)).toEqual({
      appDisplayName: "Base app",
      copyrightOwner: "Base owner",
      siteUrl: "https://taraxaco.pages.dev/",
      previewUpdateIntervalMs: 800,
      contactEmail: "production@example.com",
      githubUrl: "https://example.com/base",
      bitcoinAddress: "",
    });
    vi.stubEnv("VITE_CONTACT_EMAIL", "shell@example.com");
    expect(loadPublicEnvironment("production", directory).contactEmail).toBe("shell@example.com");
    vi.stubEnv("VITE_SITE_URL", "https://shell.example");
    expect(loadPublicEnvironment("production", directory).siteUrl).toBe("https://shell.example/");
    vi.stubEnv("VITE_BITCOIN_ADDRESS", "shell-bitcoin-address");
    expect(loadPublicEnvironment("production", directory).bitcoinAddress).toBe(
      "shell-bitcoin-address",
    );
    vi.stubEnv("VITE_CONTACT_EMAIL", "");
    expect(() => loadPublicEnvironment("production", directory)).toThrow(/VITE_CONTACT_EMAIL/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

function registerRejectsAnInvalidWebsiteOriginJTests() {
  it.each([
    "",
    "/relative",
    "ftp://example.com",
    "https://user:pass@example.com",
    "https://example.com/path",
    "https://example.com/?query=1",
    "https://example.com/#fragment",
  ])("rejects an invalid website origin %j", (siteUrl) => {
    expect(() => parsePublicEnvironment({ ...valid, VITE_SITE_URL: siteUrl })).toThrow(
      /VITE_SITE_URL/,
    );
  });
}

function registerRejectsMissingOrInvalidEmailJTests() {
  it.each([undefined, "", "  ", "invalid-private-value"])(
    "rejects missing or invalid email %j",
    (email) => {
      expect(() => parsePublicEnvironment({ ...valid, VITE_CONTACT_EMAIL: email })).toThrow(
        /VITE_CONTACT_EMAIL/,
      );
    },
  );
}

function registerRejectsMissingOrUnsafeURLJTests() {
  it.each([
    undefined,
    "",
    "  ",
    "/relative",
    "invalid-private-value",
    "javascript:alert(1)",
    "ftp://example.com",
  ])("rejects missing or unsafe URL %j", (url) => {
    expect(() => parsePublicEnvironment({ ...valid, VITE_GITHUB_URL: url })).toThrow(
      /VITE_GITHUB_URL/,
    );
  });
}

function registerRequiresNonemptySTests() {
  it.each(["VITE_APP_DISPLAY_NAME", "VITE_COPYRIGHT_OWNER"])("requires nonempty %s", (name) => {
    for (const value of [undefined, "", "   "]) {
      expect(() => parsePublicEnvironment({ ...valid, [name]: value })).toThrow(name);
    }
  });
}

function registerRejectsInvalidPreviewIntervalJTests() {
  it.each([undefined, "", "  ", "abc", "0", "-1", "1.5", "Infinity", "49", "1001", "2147483648"])(
    "rejects invalid preview interval %j",
    (value) => {
      expect(() =>
        parsePublicEnvironment({ ...valid, VITE_PREVIEW_UPDATE_INTERVAL_MS: value }),
      ).toThrow(/VITE_PREVIEW_UPDATE_INTERVAL_MS/);
    },
  );
}

function registerAcceptsPreviewIntervalBoundarySMsTests() {
  it.each([
    ["50", 50],
    ["1000", 1000],
  ] as const)("accepts preview interval boundary %s ms", (value, expected) => {
    expect(
      parsePublicEnvironment({ ...valid, VITE_PREVIEW_UPDATE_INTERVAL_MS: value }),
    ).toHaveProperty("previewUpdateIntervalMs", expected);
  });
}

function registerExplainsTheFailedIntervalConstraintForJTests() {
  it.each([
    ["abc", "provide a numeric interval in milliseconds"],
    ["1.5", "use a whole number of milliseconds"],
    ["49", "use at least 50 milliseconds"],
    ["1001", "use at most 1000 milliseconds"],
  ])("explains the failed interval constraint for %j", (value, message) => {
    expect(() =>
      parsePublicEnvironment({ ...valid, VITE_PREVIEW_UPDATE_INTERVAL_MS: value }),
    ).toThrow(`VITE_PREVIEW_UPDATE_INTERVAL_MS: ${message}`);
  });
}

const PUBLIC_ENV_NAMES = [
  "VITE_CONTACT_EMAIL",
  "VITE_GITHUB_URL",
  "VITE_APP_DISPLAY_NAME",
  "VITE_COPYRIGHT_OWNER",
  "VITE_PREVIEW_UPDATE_INTERVAL_MS",
  "VITE_BITCOIN_ADDRESS",
  "VITE_SITE_URL",
];
