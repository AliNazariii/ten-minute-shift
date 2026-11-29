# Ten-Minute Shift

A single-player, Persian-language game about site reliability engineering (SRE). Take the on-call shift for one of four fictional services, inspect evidence, choose an intervention, and check whether the service has recovered for users. The debrief lets you replay a different decision against the same traffic and external events.

[Play on GitHub Pages](https://alinazariii.github.io/ten-minute-shift/) · [Verification report](docs/status.md) · [Source research](docs/research.md) · [Scenario authoring guide](docs/authoring.md)

The archive contains 100 standalone scenarios across 12 incident families, including 42 adaptations of 41 distinct documented incidents. Three seeded practice variants are available separately.

## Run locally

Use Node.js 22.20 or later.

```sh
npm ci
npm run dev
```

## Build and test

```sh
npm run check
npm test
npm run build
npm run catalog
```

The production build goes to `dist/`. To serve it locally without URL rewrites, run `node scripts/static-server.mjs` and open either [the root URL](http://127.0.0.1:4173/#/shift/reopened-note) or [the repository subpath](http://127.0.0.1:4173/ten-minute-shift/#/shift/reopened-note).

Stop the manual static server before running the browser tests. Playwright starts its own server on port 4173. Run the checks below after building the site.

```sh
npx playwright install chromium
npm run test:browser
npm run test:performance
node scripts/screenshots.mjs
```

On macOS, these checks can use an existing Google Chrome installation. Set `CHROMIUM_PATH` to use a different Chromium executable.

## Saves and replays

Closing the tab pauses the simulation. Each replay records its scenario ID and version, the simulation model version, its seed, and the timing of the player's actions. The Progress tab exports and imports save files. Direct replay links use data stored in the same browser. To move a replay to another device, export and import its save file.

This release supports save schema 1 and simulation model 1. The importer validates every run before replacing the local save and retains the existing save if validation fails. Future changes that affect replay results require the original model and scenario data or a tested migration.

## Deploy to GitHub Pages

This repository publishes through [the Pages workflow](.github/workflows/pages.yml). Pushes to `main` and manual workflow runs from `main` build the static site, run the checks and browser tests, and deploy `dist/` after they pass.

When setting up the workflow in another repository, select **GitHub Actions** as the Pages source and allow the publishing branch in the `github-pages` environment. Relative asset paths and hash-based routing support both a domain root and a repository subpath. [GitHub Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

The simulation, scenario data, icons, and font are bundled with the site. The browser runs the game and stores progress locally. [Vazirmatn project](https://rastikerdar.github.io/vazirmatn/en) · [SIL Open Font License](public/fonts/OFL-Vazirmatn.txt)
