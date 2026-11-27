import { loadEnv } from "vite";
import { z } from "zod";
import type { PublicEnvironment } from "../src/config/build-config.ts";

const publicEnvironmentSchema = z.object({
  VITE_CONTACT_EMAIL: z.string().trim().pipe(z.email()),
  VITE_GITHUB_URL: z.string().trim().pipe(z.httpUrl()),
  VITE_APP_DISPLAY_NAME: z.string().trim().min(1),
  VITE_COPYRIGHT_OWNER: z.string().trim().min(1),
  VITE_PREVIEW_UPDATE_INTERVAL_MS: z
    .string()
    .trim()
    .min(1)
    .pipe(z.coerce.number<string>().int().min(1).max(2_147_483_647)),
});

const requirements: Record<keyof typeof publicEnvironmentSchema.shape, string> = {
  VITE_CONTACT_EMAIL: "provide a nonempty valid email address",
  VITE_GITHUB_URL: "provide an absolute HTTP(S) URL",
  VITE_APP_DISPLAY_NAME: "provide a nonempty app display name",
  VITE_COPYRIGHT_OWNER: "provide a nonempty copyright owner",
  VITE_PREVIEW_UPDATE_INTERVAL_MS: "provide an integer from 1 to 2147483647 milliseconds",
};

export function parsePublicEnvironment(input: Record<string, unknown>): PublicEnvironment {
  const result = publicEnvironmentSchema.safeParse(input);
  if (!result.success) {
    const problems = result.error.issues.map(({ path }) => {
      const name = path[0] as keyof typeof requirements;
      return `- ${name}: ${requirements[name]}`;
    });
    throw new Error(
      `Invalid application environment:\n${problems.join("\n")}\nSet these values in your environment or .env file.`,
    );
  }
  return {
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
