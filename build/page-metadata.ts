import type { PublicEnvironment } from "../src/config/build-config.ts";

function escapeAttribute(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export function renderPageMetadata(
  html: string,
  env: Pick<PublicEnvironment, "appDisplayName" | "copyrightOwner" | "siteUrl">,
) {
  const title = `${env.appDisplayName}: Markdown to PDF converter`;
  const description = `Convert Markdown to PDF for free with ${env.appDisplayName}. Write or import Markdown, customize your document, and export PDFs privately in your browser.`;
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: env.appDisplayName,
    url: env.siteUrl,
    description,
    applicationCategory: "ProductivityApplication",
    operatingSystem: "Any",
    browserRequirements: "Requires JavaScript",
    isAccessibleForFree: true,
    author: { "@type": "Organization", name: env.copyrightOwner },
  };
  const replacements: Record<string, string> = {
    NAME: escapeAttribute(env.appDisplayName),
    TITLE: escapeAttribute(title),
    DESCRIPTION: escapeAttribute(description),
    AUTHOR: escapeAttribute(env.copyrightOwner),
    URL: escapeAttribute(env.siteUrl),
    IMAGE: escapeAttribute(new URL("social-card.png", env.siteUrl).href),
    // JSON in a script element must not contain a literal closing script tag.
    STRUCTURED_DATA: JSON.stringify(structuredData).replaceAll("<", "\\u003c"),
  };
  return html.replace(
    /__PAGE_(NAME|TITLE|DESCRIPTION|AUTHOR|URL|IMAGE|STRUCTURED_DATA)__/g,
    (_, key: string) => replacements[key]!,
  );
}
