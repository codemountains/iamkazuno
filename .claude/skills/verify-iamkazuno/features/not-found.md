# Page not found

An unknown URL shows a page with a compass between two fours, the regular header, and a link back home.

## Sub-features

- `missing-page` returns HTTP 404 with the site's own page.
- `missing-home` leads back to the home page.
- `missing-works-page` treats a Works page past the last one as unknown.

## How to get to it (user POV)

- Open a URL that does not exist, such as `/missing-page` or `/works/99/`.

## Driving it with verify.mjs

Preconditions:

- The baseline in [README.md](./README.md), with the browser on `/`.

- **Unknown URL.** Run `$V browser goto /missing-page`. The output shows `HTTP status: 404 Not Found` and the title `404 – Page not found | @codemountains`.
- **Proof.** Run `$V browser snapshot --filename not-found.yml` and `$V browser screenshot --filename not-found.png`. Both show `Page not found` and `Back home`, and the screenshot shows the compass.
- **Back home.** Choose `Back home`. Run `$V browser click "getByRole('link', { name: 'Back home' })"`. The path is `/` and the title is `@codemountains`.
- **Works past the end.** Run `$V browser goto /works/99/`. The output shows `HTTP status: 404 Not Found` and the same title.

## Gotchas

- The browser logs one console error for the 404 response itself. That is expected.
- This proves the page, not Cloudflare. In production the Worker serves `404.html` through `notFoundHandling` in `cloudflare.config.ts`.
