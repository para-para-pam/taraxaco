# Cloudflare Pages deployment

The production app is live at [taraxaco.pages.dev](https://taraxaco.pages.dev/).
The Pages project is `taraxaco`, with `main` as its production branch.

Use Cloudflare Pages' native GitHub integration. Cloudflare builds each pushed
commit and publishes `dist/` after the checks pass. No GitHub Actions workflow,
Cloudflare API token, Wrangler dependency, or application server is needed.
Document processing continues to happen in the visitor's browser.

## 1. Prepare the repository

The repository already includes `scripts/cloudflare-build.sh`. Push reviewed changes
to `para-para-pam/taraxaco` on GitHub; use `main` as the production branch in the
configuration below.

## 2. Connect Cloudflare to GitHub

1. Open Cloudflare Dashboard > Workers & Pages > Create application.
2. Select **Continue to Pages** (or **Get started** in the Pages section), then
   **Import an existing Git repository**. Choose the Pages flow explicitly.
3. Choose GitHub and authorize the Cloudflare GitHub app. Grant access to only
   `para-para-pam/taraxaco` if this is the only repository you want to deploy.
4. Select the repository and begin setup.
5. Set the project name to `taraxaco` if available, and production branch to `main`.

Cloudflare also promotes Workers Builds for new projects. This guide deliberately
uses the Pages integration requested for this static app.

## 3. Configure the build

- Framework preset: **None** (the explicit command below builds the Vite app).
- Root directory: repository root; leave the override empty.
- Build command: `sh scripts/cloudflare-build.sh`.
- Build output directory: `dist`.
- Build system: version 3.

Set these build environment variables for **both Production and Preview**:

```dotenv
NODE_VERSION=26.13.1
PNPM_VERSION=12.23.0
SKIP_DEPENDENCY_INSTALL=1

VITE_CONTACT_EMAIL=contact@example.com
VITE_GITHUB_URL=https://github.com/para-para-pam/taraxaco
VITE_APP_DISPLAY_NAME=Taraxaco
VITE_COPYRIGHT_OWNER=Para Para Pam
VITE_SITE_URL=https://taraxaco.pages.dev/
VITE_PREVIEW_UPDATE_INTERVAL_MS=400
VITE_BITCOIN_ADDRESS=
```

Enter each key/value separately in Cloudflare's environment settings; spaces in
values do not need quotes in dashboard fields. Replace `contact@example.com`
with your real public contact email and adjust the display metadata as needed.
The Bitcoin address is optional; blank or omitted hides Bitcoin support.

The runtime versions above are example deployment pins, not declarations in `package.json`.
Keep `NODE_VERSION` compatible with the repository's `.nvmrc` (currently `v26`)
and update these pins deliberately when updating the toolchain.

`SKIP_DEPENDENCY_INSTALL=1` lets the script own installation and enforce the
committed lockfile. `pnpm check` then runs type checking, linting, React Doctor, tests, and the
production build. React Doctor warnings or errors also stop deployment.

The ignored local `.env` is not present in Cloudflare. Required public values
must be supplied there or the build will fail validation. Every `VITE_*` value
is embedded in the public application: never put credentials or secrets in it.
Changing a build variable requires a new deployment.

## 4. Deploy and verify

1. Select **Save and Deploy**.
2. Check the build logs for the successful install, checks, and Vite build.
3. Open [taraxaco.pages.dev](https://taraxaco.pages.dev/) for production, or the
   deployment-specific `*.pages.dev` URL for a preview.
4. Type Markdown, import a local `.md` file using the picker and drag and drop,
   check the preview, and export a PDF. Confirm fonts and page layout look right.
5. Push another commit to `main` and confirm a new production deployment appears.
   Other branches receive preview deployments by default; adjust branch controls
   if you want to limit these.

Use the project deployment history to roll back to an earlier successful
production deployment if needed.

## 5. Optional custom domain

In the Pages project, open **Custom domains > Set up a custom domain** and follow
Cloudflare's DNS instructions. Wait for the domain and HTTPS certificate to become
active before using it as the public address.

## Search and social sharing metadata

`index.html` contains the author, canonical URL, Open Graph metadata (Facebook,
LinkedIn, and other sharing clients), X card metadata, and WebApplication
structured data. These are static HTML so crawlers do not need to run the editor.
The build fills these tags from `VITE_APP_DISPLAY_NAME` (page title, search/social
descriptions, social titles and site name, and structured-data name),
`VITE_COPYRIGHT_OWNER` (author), and `VITE_SITE_URL`
(canonical URL, Open Graph URL, social-image URLs, and structured-data URL).
Change these public variables in Cloudflare's build environment for Production
and Preview, then redeploy. No HTML edit is needed. `VITE_SITE_URL` defaults to
`https://taraxaco.pages.dev/` when omitted; set it to your public HTTP(S) website
origin without credentials, a subpath, query, or fragment. A trailing slash is
added automatically. X account handles are omitted until there is an official account.

The share image is `public/social-card.png` (1200 × 630); its editable source is
`src/assets/social-card.svg`. The image artwork is static; changing the display
name updates metadata but does not regenerate the image. After deploying metadata changes, sharing platforms
may continue showing a cached preview until they fetch the URL again.

## Local verification

With Node and pnpm installed and your public environment values configured:

```sh
sh scripts/cloudflare-build.sh
```

This builds locally; publishing is performed by Cloudflare after a GitHub push.
The script does not copy `.env` into `dist/`.

## GitHub Actions alternative

Use Actions only if deployment needs to depend on additional GitHub jobs or
manual approval. That route builds `dist/` in Actions and publishes it with
`wrangler pages deploy`, using a Cloudflare API token with account-scoped
**Cloudflare Pages: Edit** permission and an account ID stored in GitHub secrets.
Do not enable two automatic publishers for the same project.

Choose the project integration type carefully: a Direct Upload project cannot
later enable Git integration without creating a new Pages project. A Git-linked
project can disable automatic builds and accept Wrangler deployments later.

## References

- [Cloudflare Pages Git integration setup](https://developers.cloudflare.com/pages/get-started/git-integration/)
- [Build image and Node/pnpm version overrides](https://developers.cloudflare.com/pages/configuration/build-image/)
- [Direct Upload with continuous integration](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/)
- [Pages custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/)
- [Production rollbacks](https://developers.cloudflare.com/pages/configuration/rollbacks/)
