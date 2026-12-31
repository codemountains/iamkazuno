---
name: verify-iamkazuno
description: Drive the iamkazuno portfolio site (Astro static HTML) in a real browser and capture proof that a change works. Use after changing pages, layout, styles, the theme toggle, navigation, Works pagination, Blog posts, the 404 page or microCMS rendering, or when asked to verify, check or screenshot the site.
---

# Verify iamkazuno

The static website has a shared header across the home page, About, paginated Works, the Blog index, individual posts and the 404 page. `scripts/verify.mjs` builds the site the way CI does, serves that build on a free local port, and drives it with [Playwright CLI](https://github.com/microsoft/playwright-cli).

Run every command from the repository root. Set the helper path in each shell call:

```sh
V=.claude/skills/verify-iamkazuno/scripts/verify.mjs
```

`npm run check` and `npm test` cover types and generated HTML. Run them too. They do not open a browser.

## Launch

Requires Node.js 24 and `npm ci`.

```sh
$V launch            # same as: $V launch pages
```

The site is usable when the command prints `READY run=<id> scenario=<name> url=<url>` and exits 0. It takes a few seconds. On failure it prints `FAIL`, removes what it started, and exits 1.

| Scenario | Content |
| --- | --- |
| `pages` | `fixtures/pages.json` includes 11 visible projects on 3 pages, 6 visible posts on 2 pages, missing fields and unsafe input |
| `empty` | `fixtures/empty.json` has no published bio, projects or posts |
| `preview` | `src/data/preview.json`, the snapshot the site uses without microCMS credentials |

The build never uses the credentials in `.env`. The helper answers microCMS requests from the fixture and fails the build on any other request. It is a production build, so it does not pick up edits. After a source change, stop and launch again.

Runs are isolated by port, build directory and browser session, so several can be active at once. With more than one active, pass the run first: `$V --run <id> doctor`. Never drive or stop a server on port 4321. That is the user's own `npm run dev` or `npm run preview`.

## Doctor

```sh
$V doctor
```

Read-only. `OK` means the server process belongs to this run, the pages and every stylesheet, script and font they refer to come from this run's build, and the source has not changed since launch. Run it before driving and whenever a result looks wrong. `FAIL` names each problem.

## Drive

`$V browser <command>` passes the command to Playwright CLI in this run's own headless browser. A path that starts with `/` after `open`, `goto` or `tab-new` resolves to this run's URL.

```sh
$V browser open /
$V browser set-reduced-motion reduce
$V browser click "getByRole('link', { name: 'Works', exact: true })"
$V browser snapshot
$V browser --help
```

Target elements by role and accessible name. The site has no test IDs, and Astro generates the class names. Pick the recipe for the feature you changed from [the feature map](features/README.md).

## Evidence

Everything goes to `output/playwright/verify/<run>/`, which Git ignores:

- `transcript.log` records every browser command and its output.
- `run.json` records the commit, source hash, scenario and times.
- `server.log` holds the preview server output.
- Files named with `--filename` land here, for example `$V browser screenshot --filename works.png --full-page`.

A proof has to meet these standards:

- Reach the page the way a visitor does, by clicking links and buttons. Use `goto` only for the first page or for a URL a visitor would type.
- Capture the action and the state after it, not only the last screen.
- Check stored state next to what is visible. For the theme, that is `localStorage`.
- Look at each screenshot before you cite it.
- Stub only external sites and microCMS. Never edit the page with `eval`. Use it to read.

This does not cover the headers in `public/_headers`, the custom domain or Cloudflare's own 404 handling, because the local preview server ignores them. It also does not cover the published microCMS content. Say so when a change touches them.

## Cleanup

```sh
$V stop
```

Stops this run's server, deletes its temporary build and closes its browser. The evidence directory stays. Stop every run you launch, including failed attempts. Never kill `node` or a browser by name.

## Keep it current

When a user-facing feature changes, update its file in `features/` in the same change.
