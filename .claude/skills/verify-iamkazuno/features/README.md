# iamkazuno verification map

This directory is the maintained source for verifying what visitors can do on the site. Read this index, then follow the file for the feature you changed.

## Baseline preconditions

- `V=.claude/skills/verify-iamkazuno/scripts/verify.mjs` is set in the current shell call.
- `$V launch` printed `READY` for the `pages` scenario, unless the feature file names another one.
- `$V doctor` prints `OK`.
- The browser is open with motion reduced: `$V browser open /`, then `$V browser set-reduced-motion reduce`.

## Driving conventions

- Treat every command as literal. Run the bullets in order, because each one starts where the last one ended.
- Start each feature file in a fresh run, or run `$V browser localstorage-clear` and `$V browser goto /` first. The theme carries over between pages.
- Separate runs can go in parallel. Commands in one run share a browser, so run them one at a time.

## Proof and skip reporting

- Report the run ID, the feature ID and the entry point with each result.
- Take the ARIA snapshot and the screenshot that the `Proof` bullet names, and look at the screenshot.
- If a step cannot run, report the command and the precondition that was not met. Do not count it as verified through another path.

## Feature entry contract

Each file has an H1, one paragraph on the visible behavior, and four H2 sections in this order: `Sub-features`, `How to get to it (user POV)`, `Driving it with verify.mjs`, `Gotchas`. Name only user paths, stable handles, commands and observable results.

## Features

- [Navigation](./navigation.md) covers the home page, main menu, skip link, social links and the narrow layout.
- [About](./about.md) covers the profile and the bio, with and without published content.
- [Works](./works.md) covers project entries, pagination and the empty state.
- [Blog](./blog.md) covers post order, pagination, local articles, external links and the empty state.
- [Theme](./theme.md) covers the dark default, the toggle and persistence.
- [Page not found](./not-found.md) covers unknown URLs and the way back.
