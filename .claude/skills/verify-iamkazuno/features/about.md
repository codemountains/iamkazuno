# About

About shows the portrait, name, role, a bio written in microCMS, and the social links. Without a published bio, the rest of the profile still appears.

## Sub-features

- `about-profile` shows the portrait, name, role and social links.
- `about-bio` renders the rich text and its links.
- `about-sanitize` drops scripts from the bio.
- `about-empty` shows the profile without a bio.

## How to get to it (user POV)

- Choose `About` in the header of any page.
- Open `/about/`.

## Driving it with verify.mjs

Preconditions:

- The baseline in [README.md](./README.md), with the browser on `/`.
- `about-empty` needs a second run, launched with `$V launch empty`.

- **Open.** Choose `About`. Run `$V browser click "getByRole('link', { name: 'About' })"`. The title is `About | @codemountains`. A title of `unsafe` means the script in the fixture bio ran.
- **Profile and bio.** Run `$V browser snapshot main`. It shows the image `@codemountains`, the heading `Kazuno Fukuda`, `Software Engineer`, `Fixture bio with a`, the link `bio link` to `https://example.org/bio`, the list `Hiking` and `Skiing`, and the three social links.
- **Portrait.** Run `$V browser eval "document.querySelector('main img').naturalWidth"`. The result is above `0`, so the image loaded.
- **Proof.** Run `$V browser snapshot --filename about.yml` and `$V browser screenshot --filename about.png --full-page`. Both show the name and the bio.
- **No bio.** In the `empty` run, open `/about/`. The snapshot shows the image, name, role and social links, with no text between the role and the social links.

## Gotchas

- The bio on the live site comes from microCMS. The fixture text proves rendering, not the published content.
