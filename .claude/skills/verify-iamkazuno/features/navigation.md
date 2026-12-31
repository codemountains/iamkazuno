# Navigation

Visitors land on the home page, move between pages with the main menu, return through the `@codemountains` link, and open the social profiles in a new tab.

## Sub-features

- `nav-menu` opens About, Works and Blog from the header and marks the current page.
- `nav-home` returns to the home page from every other page.
- `nav-skip` moves keyboard focus past the header.
- `nav-social` opens GitHub, X and Instagram in a new tab.
- `nav-narrow` stacks the header on a phone without horizontal scrolling.

## How to get to it (user POV)

- Open `/`.
- Choose `About`, `Works` or `Blog` in the header of any page.
- Choose `@codemountains` in the header of any page except home.
- Press `Tab` on a freshly loaded page to reach `Skip to main content`.
- Choose a social icon on the home page or on About.

## Driving it with verify.mjs

Preconditions:

- The baseline in [README.md](./README.md), with the browser on `/`.

- **Home.** Look at the first page. Run `$V browser snapshot`. The heading reads `@codemountains Software Engineer`, the `Social links` list has three links, and the header has no `@codemountains` link.
- **Skip link.** Press `Tab`, then `Enter`. Run `$V browser press Tab`, `$V browser screenshot --filename nav-skip.png` and `$V browser press Enter`. The screenshot shows `Skip to main content` at the top left. The URL then ends in `#content` and the snapshot changes show `main [active]`.
- **About.** Choose `About`. Run `$V browser click "getByRole('link', { name: 'About' })"`. The title is `About | @codemountains`.
- **Current page.** Run `$V browser eval "document.querySelector('header [aria-current=page]').textContent.trim()"`. The result is `About`.
- **Works.** Choose `Works`. Run `$V browser click "getByRole('link', { name: 'Works', exact: true })"`. The title is `Works | @codemountains`.
- **Blog.** Run `$V browser click "getByRole('link', { name: 'Blog', exact: true })"`. The path is `/blog/` and the main heading is `Blog`.
- **Home link.** Choose `@codemountains`. Run `$V browser click "getByRole('link', { name: '@codemountains' })"`. The title is `@codemountains` and the path is `/`.
- **Stub the social sites.** Run `$V browser route "https://github.com/**" --body stub`, `$V browser route "https://x.com/**" --body stub` and `$V browser route "https://www.instagram.com/**" --body stub`.
- **Social links.** Choose each icon. Run `$V browser click "getByRole('link', { name: 'GitHub' })"`, `$V browser click "getByRole('link', { name: 'X', exact: true })"`, `$V browser click "getByRole('link', { name: 'Instagram' })"` and `$V browser tab-list`. Tab 0 is still the home page. The other tabs are `https://github.com/codemountains`, `https://x.com/codemountains` and `https://www.instagram.com/drop_in_com/`.
- **Narrow layout.** Use a phone width and open About. Run `$V browser resize 390 844`, `$V browser click "getByRole('link', { name: 'About' })"` and `$V browser eval "[document.documentElement.scrollWidth, innerWidth]"`. Both numbers are `390`.
- **Proof.** Run `$V browser snapshot --filename nav-narrow.yml` and `$V browser screenshot --filename nav-narrow.png --full-page`. The header shows `@codemountains` above the menu, and nothing is cut off.

## Gotchas

- `X` and `Works` need `exact: true`. Accessible name matching is otherwise a substring match.
- Snapshots leave out `aria-current`, so read it with `eval`.
- Without reduced motion, the home portrait fades in over 1.6 seconds and an early screenshot catches it half drawn.
- `resize` lasts for the rest of the run.
