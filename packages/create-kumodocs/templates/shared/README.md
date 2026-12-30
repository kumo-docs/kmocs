# Website

This website is built using [Kumodocs](https://kumodocs.io/), a modern static website generator.

Documentation is organized as multiple roots under `docs/`. Each root and nested directory keeps its own `meta.json`.

## Installation

```bash
npm install
```

**Note**: feel free to use the package manager of your choice.

## Local Development

```bash
npm run start
```

This command starts a local development server and opens up a browser window. Most changes are reflected live without having to restart the server.

## Build

```bash
npm run build
```

This command generates static content into the `build` directory and can be served using any static contents hosting service.

Registered Markdown and MDX documents are also written as original Raw files, for example `build/summary/index.mdx`.

## Deployment

Using SSH:

```bash
USE_SSH=true npm run deploy
```

Not using SSH:

```bash
GIT_USER=<Your GitHub username> npm run deploy
```

If you are using GitHub pages for hosting, this command is a convenient way to build the website and push to the `gh-pages` branch.
