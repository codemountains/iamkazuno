# Blog

The Blog lists five posts per page, newest first. Choosing a title opens the article on the site or takes the visitor to an external post in a new tab.

## Sub-features

- `blog-list` shows titles and summaries in publication order and hides entries with an empty body or an invalid URL.
- `blog-pages` counts both local and external posts and returns readers to the same list page after reading a local article.
- `blog-post` shows the article, including a heading and table, and offers a link back to the list.
- `blog-external` opens the original post in a new tab.
- `blog-empty` shows `No posts to show yet.`

## How to get to it (user POV)

- Choose `Blog` in the main menu, then choose a post title.
- Choose `Next` or `Previous` below the list.
- Choose `Back to Blog` on a local article to return to the list.

## Driving it with verify.mjs

Start with the [baseline](./README.md) on `/` in the `pages` scenario. Use a separate `$V launch empty` run for the last step.

- **List.** Run `$V browser click "getByRole('link', { name: 'Blog', exact: true })"` and `$V browser snapshot --filename blog.yml`. On `/blog/`, five posts with summaries appear in order from `山行メモに区間ごとの時間を残す` and `降雪量を地図に重ねてみた` through `紅葉の稜線から色を拾う`. Neither `無効なリンク` nor `空の本文` appears. The list ends with `1 / 2` and `Next` with no `Previous`.
- **List proof.** Run `$V browser screenshot --filename blog.png --full-page`.
- **Article.** Run `$V browser click "getByRole('link', { name: '山行メモに区間ごとの時間を残す' })"`. The path is `/blog/trail-notes/`.
- **Article proof.** Run `$V browser resize 390 844`, `$V browser snapshot --filename blog-post.yml` and `$V browser screenshot --filename blog-post.png --full-page`. Look for `写真からたどる行程` and the table with columns `区間` and `所要時間`. Check that `$V browser eval "[document.documentElement.scrollWidth, innerWidth]"` returns two values of `390`.
- **Return.** Run `$V browser click "getByRole('link', { name: 'Back to Blog' })"`. The path is `/blog/` again.
- **Next page.** Run `$V browser click "getByRole('link', { name: 'Next' })"` and `$V browser snapshot main`. On `/blog/page/2/`, the only post is `山小屋で描いた帰り道の地図`. The list ends with `Previous` and `2 / 2` with no `Next`.
- **Return to page two.** Run `$V browser click "getByRole('link', { name: '山小屋で描いた帰り道の地図' })"`. On `/blog/hut-sketch/`, run `$V browser click "getByRole('link', { name: 'Back to Blog' })"`, `$V browser snapshot --filename blog-2.yml` and `$V browser screenshot --filename blog-2.png --full-page`. The path is `/blog/page/2/` again and the page number is `2 / 2`.
- **Previous page.** Run `$V browser click "getByRole('link', { name: 'Previous' })"`. The path is `/blog/` again.
- **External post.** Run `$V browser route "https://example.org/**" --body stub`, `$V browser click "getByRole('link', { name: '降雪量を地図に重ねてみた' })"` and `$V browser tab-list`. The first tab stays on `/blog/` and the new tab opens `https://example.org/snow-map`.
- **Empty.** In the `empty` run, open `/` and choose `Blog`. Run `$V browser snapshot main`. The page shows `No posts to show yet.`

## Gotchas

- Use `exact: true` for the menu link because `Back to Blog` also contains the word `Blog`.
- The fixture puts the second-newest post first so a missing sort request is visible in the browser.
