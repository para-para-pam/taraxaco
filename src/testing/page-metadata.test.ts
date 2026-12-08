import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderPageMetadata } from "../../build/page-metadata.ts";

const template = readFileSync("index.html", "utf8");

describe("page metadata", () => {
  it(
    "renders the configured author and website consistently for crawlers",
    testRendersTheConfiguredAuthorAndWebsiteConsistentlyForCrawlers,
  );

  it(
    "uses the display name in the page title, social metadata, and structured data",
    testUsesTheDisplayNameInThePageTitleSocialMetadataAndStructuredData,
  );

  it(
    "keeps HTML-like display names from closing the title or structured-data script",
    testKeepsHTMLLikeDisplayNamesFromClosingTheTitleOrStructuredDataScript,
  );
});

function testRendersTheConfiguredAuthorAndWebsiteConsistentlyForCrawlers() {
  const html = renderPageMetadata(template, {
    appDisplayName: "Taraxaco",
    copyrightOwner: 'Paper & "Ink" </script><script data-injected>alert(1)</script>',
    siteUrl: "https://example.com/",
  });
  const page = new DOMParser().parseFromString(html, "text/html");
  const author = 'Paper & "Ink" </script><script data-injected>alert(1)</script>';
  expect(page.querySelector('meta[name="author"]')?.getAttribute("content")).toBe(author);
  expect(page.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
    "https://example.com/",
  );
  expect(page.querySelector('meta[property="og:url"]')?.getAttribute("content")).toBe(
    "https://example.com/",
  );
  for (const selector of ['meta[property="og:image"]', 'meta[name="twitter:image"]']) {
    expect(page.querySelector(selector)?.getAttribute("content")).toBe(
      "https://example.com/social-card.png",
    );
  }
  const data = JSON.parse(page.querySelector('script[type="application/ld+json"]')!.textContent!);
  expect(data.url).toBe("https://example.com/");
  expect(data.author.name).toBe(author);
  expect(page.querySelector("[data-injected]")).toBeNull();
}

function testUsesTheDisplayNameInThePageTitleSocialMetadataAndStructuredData() {
  const html = renderPageMetadata(template, {
    appDisplayName: 'Paper & "Ink" <Studio>',
    copyrightOwner: "Example owner",
    siteUrl: "https://example.com/",
  });
  const page = new DOMParser().parseFromString(html, "text/html");
  expect(page.title).toBe('Paper & "Ink" <Studio>: Markdown to PDF converter');
  expect(page.querySelector('meta[property="og:site_name"]')?.getAttribute("content")).toBe(
    'Paper & "Ink" <Studio>',
  );
  for (const selector of ['meta[property="og:title"]', 'meta[name="twitter:title"]']) {
    expect(page.querySelector(selector)?.getAttribute("content")).toBe(
      'Paper & "Ink" <Studio>: Markdown to PDF converter',
    );
  }
  for (const selector of [
    'meta[name="description"]',
    'meta[property="og:description"]',
    'meta[name="twitter:description"]',
  ]) {
    expect(page.querySelector(selector)?.getAttribute("content")).toBe(
      'Convert Markdown to PDF for free with Paper & "Ink" <Studio>. Write or import Markdown, customize your document, and export PDFs privately in your browser.',
    );
  }
  const data = JSON.parse(page.querySelector('script[type="application/ld+json"]')!.textContent!);
  expect(data.name).toBe('Paper & "Ink" <Studio>');
  expect(data.description).toContain('Paper & "Ink" <Studio>');
  expect(page.querySelector("studio")).toBeNull();
}

function testKeepsHTMLLikeDisplayNamesFromClosingTheTitleOrStructuredDataScript() {
  const name = "</title></script><script data-brand-injected>alert(1)</script>";
  const html = renderPageMetadata(template, {
    appDisplayName: name,
    copyrightOwner: "Example owner",
    siteUrl: "https://example.com/",
  });
  const page = new DOMParser().parseFromString(html, "text/html");
  expect(page.title).toBe(
    "</title></script><script data-brand-injected>alert(1)</script>: Markdown to PDF converter",
  );
  expect(page.querySelector("[data-brand-injected]")).toBeNull();
  const data = JSON.parse(page.querySelector('script[type="application/ld+json"]')!.textContent!);
  expect(data.name).toBe(name);
}
