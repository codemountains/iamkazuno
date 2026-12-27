# iamkazuno

@codemountains’ portfolio, built with Astro and published as static HTML.

## Local development

Use Node.js 24 and npm.

```sh
npm ci
cp -n .env.example .env
npm run dev
```

Open the [local site](http://localhost:4321/) to see your changes.
Run `npm run check` to check types and `npm test` to verify HTML generation against a mock API.

## Configure microCMS

For local development, set these variables in `.env`. For production, set them in your build environment.

| Environment variable | Value |
| --- | --- |
| `MICROCMS_SERVICE_DOMAIN` | The subdomain only. For `example.microcms.io`, use `example`. |
| `MICROCMS_API_KEY` | An API key with GET access to both `about` and `works`. |

Astro uses the API key only on the server. Git ignores `.env`.
Restart the development server after changing environment variables.

If both variables are unset, the site uses the snapshot in `src/data/preview.json`.
If you set only one variable, or if authentication or a network request fails, the site reports an error.

## Update and publish content

Edit and publish the About bio and Works entries in microCMS. The site fetches all published projects in the order shown in the microCMS dashboard. Works displays five projects per page, starting at `/works/` and continuing at `/works/2/`.

| Page | Endpoint | API type | Fields |
| --- | --- | --- | --- |
| About | `about` | Object | `bio` (rich text) |
| Works | `works` | List | `icon` (text), `title` (text), `headline` (text), `description` (rich text), `url` (text) |

For each project on the Works page, use the following fields to control how it appears.

- Enter a single emoji such as `🏔️` or `🎿` in `icon`. At build time, Astro embeds the matching [Fluent Emoji 3D](https://github.com/microsoft/fluentui-emoji) WebP image in the HTML. If the field is blank, contains multiple emoji, or uses an unsupported emoji, the site displays a box icon.
- Leave `url` blank to display the title as plain text.
- Add a `headline` to display it between the title and the description.

The site sanitizes rich text on both pages before rendering it, removing scripts, iframes, and other disallowed elements.

During development, reload the page to fetch the latest published content.
For production, [configure the microCMS webhooks](#rebuild-on-microcms-changes) to rebuild automatically.
To review the build locally, run `npm run build` followed by `npm run preview`.

The profile photo is stored in `public/codemountains.jpg`.
Open Graph and Twitter Cards share the static 1200 × 630 image in `public/og.png`.
The deployment workflow sets `CLOUDFLARE_CUSTOM_DOMAIN` at build time for absolute share URLs,
canonical links, and structured data on the home and About pages.
With this setting, Astro also generates `robots.txt` and `sitemap.xml` from the built pages,
including all Works pages and excluding the 404 page.
To preview these URLs locally, run `CLOUDFLARE_CUSTOM_DOMAIN=example.com npm run build`.
Edit `src/lib/social.ts` to update the GitHub, X, and Instagram links.

## Deploy to Cloudflare Workers

The [deployment workflow](.github/workflows/deploy.yml) runs on pushes to `main`,
manual runs on `main`, and `microcms_build` repository dispatches on the default branch (`main`).
It checks types, runs tests, builds the site from microCMS, and publishes `dist/`
as static assets to the `iamkazuno` Worker defined in [cloudflare.config.ts](cloudflare.config.ts).

Pushes that change only files listed under `paths-ignore` in the workflow, such as this README or the tests, do not deploy.
If a deployment fails and the next push is skipped, run the workflow manually to publish the earlier change.

Before the first push, add these [GitHub Actions repository secrets](https://github.com/codemountains/iamkazuno/settings/secrets/actions).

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
To check packaging locally without publishing, run `npm run build` followed by `npx cf deploy dist --dry-run`.

### Rebuild on microCMS changes

Once the workflow is on `main`, configure the [GitHub Actions integration](https://help.microcms.io/ja/knowledge/webhook-github-actions-settings).

1. Create a [fine-grained GitHub token](https://github.com/settings/personal-access-tokens/new) with resource owner `codemountains`, access only to `iamkazuno`, and **Contents → Read and write**.
2. For **each** API (`about` and `works`), open **API settings → Webhook → Add → GitHub Actions** in microCMS.
3. Enter the token, owner `codemountains`, repository `iamkazuno`, and trigger event name `microcms_build`.
4. Enable publishing and updates (including Works reordering), unpublishing, and deletion of published content. Leave draft events off. Save both webhooks.
5. After publishing a change, verify the run in [GitHub Actions](https://github.com/codemountains/iamkazuno/actions/workflows/deploy.yml).

Replace the token in both webhooks before it expires. To rebuild manually, select **Run workflow** on `main`.
