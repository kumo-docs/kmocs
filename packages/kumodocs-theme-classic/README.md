# `@kumodocs/theme-classic`

The classic theme for Kumodocs.

## Installation

Add `kumodocs/theme-classic` to your package:

```bash
npm i @kumodocs/theme-classic
# or
yarn add @kumodocs/theme-classic
```

Modify your `kumodocs.config.js`:

```diff
module.exports = {
  ...
+ themes: ['@kumodocs/theme-classic'],
  ...
}
```

## Swizzling components

```bash
$ npm swizzle @kumodocs/theme-classic [component name]
```

All components used by this theme can be found [here](https://github.com/kumo-docs/kumodocs/tree/main/packages/kumodocs-theme-classic/src/theme)
