# Theme

The site starts dark for every new visitor. The moon and sun button in the header switches to light and back, and the choice stays across pages and visits.

## Sub-features

- `theme-default` starts dark, whatever the system setting is.
- `theme-toggle` switches the colors, icon and pressed state.
- `theme-persist` keeps the choice after a reload and on other pages.

## How to get to it (user POV)

- Choose the `Light mode` button in the header of any page.

## Driving it with verify.mjs

Preconditions:

- The baseline in [README.md](./README.md), with the browser on `/` and no stored theme.

- **Dark default.** Prefer light in the system setting and reload. Run `$V browser set-color-scheme light`, `$V browser reload` and `$V browser eval "[getComputedStyle(document.documentElement).backgroundColor, document.querySelector('#theme').ariaPressed, localStorage.getItem('theme')]"`. The result is `rgb(34, 34, 34)`, `false` and `null`.
- **Dark proof.** Run `$V browser screenshot --filename theme-dark.png`. The page is dark and the button shows a moon.
- **Switch to light.** Choose the button. Run `$V browser click "getByRole('button', { name: 'Light mode' })"` and `$V browser eval "[getComputedStyle(document.documentElement).backgroundColor, document.querySelector('#theme').ariaPressed, localStorage.getItem('theme')]"`. The result is `rgb(251, 252, 254)`, `true` and `light`.
- **Light proof.** Run `$V browser screenshot --filename theme-light.png`. The page is light and the button shows a sun.
- **Another page.** Choose `About`. Run `$V browser click "getByRole('link', { name: 'About' })"` and `$V browser eval "[getComputedStyle(document.documentElement).backgroundColor, document.querySelector('#theme').ariaPressed, localStorage.getItem('theme')]"`. The result is still light.
- **Reload.** Run `$V browser reload` and `$V browser snapshot --filename theme-light.yml`. The button `Light mode` is `[pressed]`.
- **Switch back.** Choose the button and reload. Run `$V browser click "getByRole('button', { name: 'Light mode' })"`, `$V browser reload` and `$V browser eval "[getComputedStyle(document.documentElement).backgroundColor, document.querySelector('#theme').ariaPressed, localStorage.getItem('theme')]"`. The result is `rgb(34, 34, 34)`, `false` and `dark`.

## Gotchas

- Without reduced motion, the colors fade for 0.35 seconds, so an immediate `eval` returns a color in between.
- The button name stays `Light mode` in both themes. Only the pressed state changes.
- `set-color-scheme` lasts for the rest of the run.
