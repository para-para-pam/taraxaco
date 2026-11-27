import { loadEnv } from "vite";
import { z } from "zod";
import type { PublicEnvironment } from "../src/config/build-config.ts";

function requiredString(description: string) {
  const error = `provide ${description}`;
  return z.string({ error }).trim().min(1, { error });
}

const publicEnvironmentSchema = z.object({
  VITE_BITCOIN_ADDRESS: z.string().trim().default(""),
  VITE_CONTACT_EMAIL: requiredString("an email address").pipe(
    z.email({ error: "provide a valid email address" }),
  ),
  VITE_GITHUB_URL: requiredString("a repository URL").pipe(
    z.httpUrl({ error: "provide an absolute HTTP(S) URL" }),
  ),
  VITE_APP_DISPLAY_NAME: requiredString("a nonempty app display name"),
  VITE_COPYRIGHT_OWNER: requiredString("a nonempty copyright owner"),
  VITE_PREVIEW_UPDATE_INTERVAL_MS: requiredString("a preview update interval in milliseconds").pipe(
    z.coerce
      .number<string>({ error: "provide a numeric interval in milliseconds" })
      .int({ error: "use a whole number of milliseconds" })
      .min(1, { error: "use at least 1 millisecond" })
      .max(2_147_483_647, { error: "use at most 2147483647 milliseconds" }),
  ),
});

export function parsePublicEnvironment(input: Record<string, unknown>): PublicEnvironment {
  const result = publicEnvironmentSchema.safeParse(input);
  if (!result.success) {
    const problems = result.error.issues.map(
      ({ path, message }) => `- ${path.join(".")}: ${message}`,
    );
    throw new Error(
      `Invalid application environment:\n${problems.join("\n")}\nSet these values in your environment or .env file.`,
    );
  }
  return {
    bitcoinAddress: result.data.VITE_BITCOIN_ADDRESS,
    contactEmail: result.data.VITE_CONTACT_EMAIL,
    githubUrl: result.data.VITE_GITHUB_URL,
    appDisplayName: result.data.VITE_APP_DISPLAY_NAME,
    copyrightOwner: result.data.VITE_COPYRIGHT_OWNER,
    previewUpdateIntervalMs: result.data.VITE_PREVIEW_UPDATE_INTERVAL_MS,
  };
}

export function loadPublicEnvironment(mode: string, directory: string): PublicEnvironment {
  return parsePublicEnvironment(loadEnv(mode, directory, "VITE_"));
}
