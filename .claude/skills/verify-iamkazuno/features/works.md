# Works

Works lists projects in microCMS order, five to a page. Each entry shows whichever of icon, title, headline and description it has. Without projects, the page shows an illustration and a message.

## Sub-features

- `works-entry` shows the icon, linked title, headline and description.
- `works-fallback` handles a missing icon, link or title, and hides blank entries.
- `works-unsafe` shows a project with an unsafe URL as plain text.
- `works-pages` moves between pages with `Next` and `Previous`.
- `works-empty` shows `No projects to show yet.`

## How to get to it (user POV)

- Choose `Works` in the header of any page.
- Choose `Next` or `Previous` below the list.
- Open `/works/` or `/works/2/`.

## Driving it with verify.mjs

Preconditions:

- The baseline in [README.md](./README.md), with the browser on `/`.
- `works-empty` needs a second run, launched with `$V launch empty`.

- **Open.** Choose `Works`. Run `$V browser click "getByRole('link', { name: 'Works', exact: true })"`. The title is `Works | @codemountains`.
- **Entries.** Run `$V browser snapshot main`. The list has five items in this order: the link `Emoji Project` with `Has every field` and a `docs` link, the heading `Plain Project` without a link, the heading `Unsafe Project` without a link, the link `hostname.example.org`, and `Headline Only` without a heading. The page number is `1 / 3` and there is no `Previous`.
- **Icons.** Run `$V browser eval "Array.from(document.querySelectorAll('main li .icon'), icon => icon.firstElementChild.tagName.toLowerCase())"`. The result is `img` followed by four `svg`.
- **First page proof.** Run `$V browser screenshot --filename works-1.png --full-page`. The mountain emoji is next to `Emoji Project`, and the other entries have a box icon.
- **Next.** Choose `Next`. Run `$V browser click "getByRole('link', { name: 'Next' })"` and `$V browser snapshot main`. The path is `/works/2/`, the title is `Works – Page 2 | @codemountains`, and the list is `Project 6` to `Project 10` with `Previous`, `2 / 3` and `Next`.
- **Last page.** Choose `Next` again. Run `$V browser click "getByRole('link', { name: 'Next' })"` and `$V browser snapshot main`. The list is only `Project 11`, with `Previous`, `3 / 3` and no `Next`.
- **Previous.** Choose `Previous` twice. Run `$V browser click "getByRole('link', { name: 'Previous' })"` and `$V browser click "getByRole('link', { name: 'Previous' })"`. The path is `/works/` again.
- **Proof.** Run `$V browser snapshot --filename works.yml`. It shows `Works` and `1 / 3`.
- **Empty.** In the `empty` run, open `/works/`. The snapshot shows `No projects to show yet.` and no `Works pagination`.

## Gotchas

- Icons are hidden from assistive technology, so snapshots leave them out. Use the `eval` command and the screenshot.
- The `preview` scenario has two projects, so it never shows pagination.
- Project links open external sites in a new tab. Stub the host with `$V browser route` before you choose one.
