# iamkazuno

The source of [iamkaz.uno](https://iamkaz.uno), @codemountains’ portfolio.
Astro builds HTML and Markdown from content in microCMS, and GitHub Actions publishes both to Cloudflare Workers.

[![The share image of iamkaz.uno, with a photo of @codemountains holding skis](public/og.png)](https://iamkaz.uno)

## Local development

Use Node.js 24 and npm. You do not need a microCMS or Cloudflare account.

```sh
npm ci
npm run dev
```

Open the [local site](http://localhost:4321/) to see your changes.
Until you configure microCMS, the site shows the content in `src/data/preview.json`.

## Make it your own

To reuse this site, fork the repository and replace the parts that describe @codemountains.

1. Edit your name, handle, role, descriptions, and social links in `src/lib/profile.ts`. To add or remove a social network, also edit `src/components/SocialLinks.astro`.
2. Replace the images in `public/`: `codemountains.jpg` (460 × 460 profile photo), `og.png` (1200 × 630 share image), and `favicon.png` (96 × 96).
3. Replace the bio, projects and posts in `src/data/preview.json`, or [configure microCMS](#configure-microcms).
4. Change the Worker `name` in `cloudflare.config.ts` before you [deploy](#deploy-to-cloudflare-workers).

## Configure microCMS

For local development, run `cp -n .env.example .env` and set these variables in `.env`. For production, set them in your build environment.

| Environment variable | Value |
| --- | --- |
| `MICROCMS_SERVICE_DOMAIN` | The subdomain only. For `example.microcms.io`, use `example`. |
| `MICROCMS_API_KEY` | An API key with GET access to `about`, `works` and `blogs`. |

Astro uses the API key only on the server. Git ignores `.env`.
Restart the development server after changing environment variables.

If both variables are unset, the site uses the snapshot in `src/data/preview.json`.
If you set only one variable, or if authentication or a network request fails, the site reports an error.

## Update and publish content

Edit and publish the About bio, Works entries and Blog posts in microCMS. Works displays five projects per page in dashboard order, starting at `/works/` and continuing at `/works/2/`.

| Page | Endpoint | API type | Fields |
| --- | --- | --- | --- |
| About | `about` | Object | `bio` (rich text), `bio_ja` (rich text) |
| Works | `works` | List | `icon` (text), `title` (text), `headline` (text), `description` (rich text), `url` (text) |
| Blog | `blogs` | List | `title` (text), `description` (text area), `content` (repeater, one item) |

About displays the Japanese bio (`bio_ja`) below the English bio (`bio`). Empty bios are hidden.

Blog lists five published posts per page, newest first, starting at `/blog/` and continuing at `/blog/page/2/`. Dates use Japan time.
Enter a title and summary, then choose one custom field in `content`.

- For a local article, add rich text to `blog_body.body`. The content ID determines the URL at `/blog/{id}/`.
- For an external article, enter an absolute HTTP or HTTPS URL in `external_blog.url`. The title opens the original post in a new tab.

Entries with an empty body or an invalid external URL are skipped.

For each project on the Works page, use the following fields to control how it appears.

- Enter a single emoji such as `🏔️` or `🎿` in `icon`. At build time, Astro embeds the matching [Fluent Emoji 3D](https://github.com/microsoft/fluentui-emoji) WebP image in the HTML. If the field is blank, contains multiple emoji, or uses an unsupported emoji, the site displays a box icon.
- Leave `url` blank to display the title as plain text.
- Add a `headline` to display it between the title and the description.

The site sanitizes rich text before rendering it, removing scripts, iframes, and other disallowed elements.

During development, reload the page to fetch the latest published content.
For production, [configure the microCMS webhooks](#rebuild-on-microcms-changes) to rebuild automatically.
To review the build locally, run `npm run build` followed by `npm run preview`.

The deployment workflow sets `CLOUDFLARE_CUSTOM_DOMAIN` at build time for absolute share URLs,
canonical links, and structured data on the home page, About page and local articles.
With this setting, Astro also generates `sitemap.xml` and links it from `robots.txt`.
The sitemap includes all Works and Blog pages, including local articles. It excludes the 404 page.
To preview these URLs locally, run `CLOUDFLARE_CUSTOM_DOMAIN=example.com npm run build`.

## Agent access

The Worker serves HTML by default. Request the home page, About, Works, Blog or an article with
`Accept: text/markdown` to get the Markdown version. Both responses include `Vary: Accept`.
Astro converts the sanitized pages at build time, so reading Markdown never calls microCMS.
The [Worker configuration](cloudflare.config.ts) lists the paths that run the Worker first.
Include any new page routes there.

With `CLOUDFLARE_CUSTOM_DOMAIN` set, the home page advertises two resources in its `Link` header.

- `/.well-known/ai-catalog.json` describes the portfolio guide and example questions.
- `/.well-known/agent-skills/index.json` links to the guide and includes its SHA-256 digest.

Browsers with WebMCP support can call `get_profile` and `list_projects` on the built pages.
These tools only read public Markdown. The site has no public API, remote MCP server or A2A agent.
The Content Signals in [astro.config.mjs](astro.config.mjs) allow search and AI answers and opt out of AI training.

`npm run preview` serves the static files, including `/about/index.md`. Run `npm run test:worker`
after building to test the actual Worker routing and headers locally with Miniflare.

## Deploy to Cloudflare Workers

The [deployment workflow](.github/workflows/deploy.yml) runs on pushes to `main`,
manual runs on `main`, and `microcms_build` repository dispatches on the default branch (`main`).
It checks types, runs tests, builds the site from microCMS, and publishes the
[Worker](src/worker.mjs) and the static files from `dist/` together.

Pushes that change only files listed under `paths-ignore` in the workflow, such as this README or the tests, do not deploy.
If a deployment fails and the next push is skipped, run the workflow manually to publish the earlier change.

Before the first push, add these repository secrets in **Settings → Secrets and variables → Actions**.
In a fork, also enable workflows in the **Actions** tab.

| Secret | Value |
| --- | --- |
| `CLOUDFLARE_ACCOUNT_ID` | The Cloudflare account ID that owns the Worker. |
| `CLOUDFLARE_API_TOKEN` | A [Cloudflare CI token](https://developers.cloudflare.com/cf/ci/) with Workers Scripts edit access scoped to that account. |
| `MICROCMS_SERVICE_DOMAIN` | The service subdomain described above. |
| `MICROCMS_API_KEY` | The read-only API key described above. |
| `CLOUDFLARE_CUSTOM_DOMAIN` | One hostname in an active Cloudflare zone, such as `example.com`, without a scheme or path. |

After adding or updating the custom domain secret, run **Deploy to Cloudflare Workers** on
`main` to apply it. Deployment requires the hostname and disables the `workers.dev` address.
The hostname becomes public when Cloudflare provisions DNS and TLS.

The workflow requires both microCMS secrets to prevent publishing the preview snapshot.
`npm run build` packages the Worker and assets in `.cloudflare/output/`.
To check the package without publishing, run `npx cf deploy --prebuilt --dry-run`.

### Rebuild on microCMS changes

Once the workflow is on `main`, configure the [GitHub Actions integration](https://help.microcms.io/ja/knowledge/webhook-github-actions-settings).

1. Create a [fine-grained GitHub token](https://github.com/settings/personal-access-tokens/new) with your repository’s owner as the resource owner, access only to your repository, and **Contents → Read and write**.
2. For **each** API (`about`, `works` and `blogs`), open **API settings → Webhook → Add → GitHub Actions** in microCMS.
3. Enter the token, your repository’s owner and name, and the trigger event name `microcms_build`.
4. Enable publishing and updates (including Works reordering), unpublishing, and deletion of published content. Leave draft events off. Save each webhook.
5. After publishing a change, verify the run of **Deploy to Cloudflare Workers** in the **Actions** tab.

Replace the token in all webhooks before it expires. To rebuild manually, select **Run workflow** on `main`.

## Contribute

Report bugs in [GitHub Issues](https://github.com/codemountains/iamkazuno/issues), or open a pull request with a fix.
This is a personal site, so open an issue before you change its design or content.

Before you open a pull request, run the checks that CI runs. They need no secrets.

```sh
npm run check
npm test
CLOUDFLARE_CUSTOM_DOMAIN=portfolio.example.com npm run build
npm run test:worker
npx cf deploy --prebuilt --dry-run
```

To check the pages in a real browser, follow [the verification guide](.claude/skills/verify-iamkazuno/SKILL.md).

## License

The source code is available under the [MIT License](LICENSE).

The license does not cover the content about @codemountains: the photo and the images made from it (`public/codemountains.jpg`, `public/og.png`, and `public/favicon.png`), and the text in `src/lib/profile.ts` and `src/data/preview.json`.
Replace this content before you publish your own site.

The fonts and icons keep their own licenses, which are in [`public/licenses/`](public/licenses/).
