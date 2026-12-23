# Chongzhi Yin — Academic Profile

Static source for <https://yinchongzhi.github.io/>.

The static homepage and the TPHT explorer are available in English, Simplified Chinese, Traditional Chinese, Japanese, Korean and Arabic. Both root pages follow the visitor's language preference and accept legacy `?lang=` links. Each language also has a stable, pre-rendered URL; for example, `/ja/` and `/tpht/ja/`. Links to the explorer can select a target with `#5a`, `#5b`, `#5c` or `#cold`.

## Publishing

GitHub Pages serves the files in the `main` branch root. Edit the two root templates (`index.html`, `tpht/index.html`) and their dictionaries, then run `node scripts/build-pages.mjs` to refresh all HTML, reciprocal language links, canonical metadata and the sitemap. Do not edit generated language subdirectories. Keep the profile modification timestamp and the generator's sitemap dates accurate when publishing changes. Check all language versions via HTTP before publishing.

Run `node scripts/build-pages.mjs` after editing the Japan Travel Atlas or station too. The generator refreshes each page's Content Security Policy, including the exact hashes of the inline scripts and stylesheet in the atlas. Review changes to those blocks before building. Run `node --test scripts/security.test.mjs` before pushing.

For atlas releases, test with disposable ratings: reject an invalid backup, cancel a replacement, simulate unavailable storage, and check that only the personal HTML download includes the ratings. Verify that opening the atlas does not contact GeoJS; IP estimation and the map are opt-in.

## Research content

- `assets/research-copy.js` and `assets/tpht/copy.js` are the two dictionaries. Keep their respective language key sets aligned. Localized leaf elements use `data-copy`; avoid nesting elements of the same type inside them.
- `assets/research-updates.css` extends the original layout and appearance controls.
- `assets/research-tools.js` reads three journal articles, the archived software and the AGU26 conference abstract under `assets/citations/` for the copy/download dialog.
- The AGU26 entry at `#agu26` uses the meeting's local date, the [official abstract](https://studio.m-anage.com/agu/agu26/meetingapp.cgi/Paper/2096914) and the [A43B program](https://studio.m-anage.com/agu/agu26/meetingapp.cgi/Session/284928#isCurrent).
- TPHT media and the chart data are served from this repository. Their sources and interpretation are documented in `assets/RESEARCH_MEDIA.md`.
- The public CV includes the 11 December 2026 research update and the new GitHub and homepage links as of 12 December 2026.

The ChatGPT Sites project mirrors the public site under `web/`. Synchronize the two copies manually when publishing changes.
