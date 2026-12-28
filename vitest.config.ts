/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {fileURLToPath} from 'node:url';
import {defineConfig, type ViteUserConfig} from 'vitest/config';
import react from '@vitejs/plugin-react';

import {transformWithOxc} from 'vite';

// Force UTC so snapshots involving dates are stable across local & CI runs.
process.env.TZ = 'UTC';
// Force English Git error messages in snapshots, without changing the locale
// like LC_ALL would: LANGUAGE only selects the gettext translations.
process.env.LANGUAGE = 'en';

const rootDir = fileURLToPath(new URL('.', import.meta.url));

const ignorePatterns = [
  '.claude',
  '.codex',
  '**/node_modules/**',
  '**/__fixtures__/**',
  '**/__mocks__/**',
  '**/testUtils.ts',
  // Built outputs — we test sources, not the compiled `lib/`.
  '**/packages/kumodocs/lib/**',
  '**/packages/kumodocs-logger/lib/**',
  '**/packages/kumodocs-utils/lib/**',
  '**/packages/kumodocs-utils-common/lib/**',
  '**/packages/kumodocs-utils-validation/lib/**',
  '**/packages/kumodocs-plugin-content-blog/lib/**',
  '**/packages/kumodocs-plugin-content-docs/lib/**',
  '**/packages/kumodocs-plugin-content-pages/lib/**',
  '**/packages/kumodocs-theme-classic/lib/**',
  '**/packages/kumodocs-theme-common/lib/**',
  '**/test/**',
  '**/argos/**',
];

type AliasOptions = NonNullable<ViteUserConfig['resolve']>['alias'];

const resolveAliases: AliasOptions = [
  // Resolve `@kumodocs/<exportName>` to `kumodocs-core` source files
  {
    find: /^@kumodocs\/(BrowserOnly|ComponentCreator|constants|ExecutionEnvironment|Head|Interpolate|isInternalUrl|Link|Noop|renderRoutes|router|Translate|use.*)$/,
    replacement: `${rootDir}packages/kumodocs/src/client/exports/$1`,
  },

  // Stub `@generated/*` modules for tests
  {find: /^@generated\/.*/, replacement: `${rootDir}test/emptyModule.ts`},

  // Resolve `@theme/*` components provided by theme-search-algolia
  {
    find: /^@theme\/(SearchTranslations)$/,
    replacement: `${rootDir}packages/kumodocs-theme-search-algolia/src/theme/$1`,
  },

  // Resolve `@theme/*` aliases to theme-classic components
  // This won't always be true, but good enough for now
  {
    find: /^@theme\/(.*)$/,
    replacement: '@kumodocs/theme-classic/src/theme/$1',
  },

  // Resolve `@site/*` aliases against our own website
  // Because our own site can have tests involving that alias
  {find: /^@site\/(.*)$/, replacement: `${rootDir}website/$1`},

  // Resolving content plugins client exports to src instead of lib
  // This way, tests work without having to rebuild those packages
  {
    find: /^@kumodocs\/plugin-content-(docs|blog|pages)\/client$/,
    replacement: `${rootDir}packages/kumodocs-plugin-content-$1/src/client/index.ts`,
  },
  // Resolve content plugins (bare package) to src instead of lib.
  {
    find: /^@kumodocs\/plugin-content-(docs|blog|pages)$/,
    replacement: `${rootDir}packages/kumodocs-plugin-content-$1/src/index.ts`,
  },
  // Resolve @kumodocs/utils to src instead of lib.
  {
    find: /^@kumodocs\/utils$/,
    replacement: `${rootDir}packages/kumodocs-utils/src/index.ts`,
  },
  // Resolve @kumodocs/glob to src instead of lib.
  {
    find: /^@kumodocs\/glob$/,
    replacement: `${rootDir}packages/kumodocs-glob/src/index.ts`,
  },
  // Resolve @kumodocs/fs to src instead of lib.
  {
    find: /^@kumodocs\/fs$/,
    replacement: `${rootDir}packages/kumodocs-fs/src/index.ts`,
  },
  // Resolve @kumodocs/utils-validation to src instead of lib.
  {
    find: /^@kumodocs\/utils-validation$/,
    replacement: `${rootDir}packages/kumodocs-utils-validation/src/index.ts`,
  },
];

// Apparently Vitest can't interpret .js files as JSX?
// and we have many files like that in theme lib/theme output dir
// Not sure why we need this to ensure .js files are parsed as JSX by Oxc
// This must be configurable??? But can't find how
function kumodocsJsAsJsx() {
  return {
    name: 'kumodocs-js-as-jsx',
    enforce: 'pre' as const,
    async transform(code: string, id: string) {
      const cleanId = id.split('?')[0];
      if (cleanId.endsWith('.js') && cleanId.includes('/packages/kumodocs-')) {
        return transformWithOxc(code, cleanId, {
          lang: 'jsx',
        });
      }
      return null;
    },
  };
}

export default defineConfig({
  plugins: [kumodocsJsAsJsx(), react()],
  resolve: {
    alias: resolveAliases,
  },
  test: {
    setupFiles: ['test/setup.ts'],
    environment: 'node',
    environmentOptions: {
      jsdom: {
        url: 'https://kumodocs.io/',
      },
    },
    // Default 5s timeout often fails on Windows runners.
    // See https://github.com/kumo-docs/kumodocs/pull/8259
    testTimeout: 25000,
    include: [
      // Vitest default
      '**/*.{test,spec}.?(c|m)[jt]s?(x)',
      // Legacy code, forked from react-ideal-image
      'packages/kumodocs-plugin-ideal-image/src/theme/IdealImageLegacy/__tests__/*.js',
    ],
    exclude: ignorePatterns,
    snapshotSerializers: [
      // TOP: applied last
      // Capture Error.cause in snapshots, see https://github.com/vitest-dev/vitest/issues/10339
      `test/snapshotErrorCause.ts`,
      // Normalize absolute/Windows/posix/temp paths across machines/CI.
      `test/snapshotPathNormalizer.ts`,
      // Turns ANSI escape sequences into human-readable `<cyan>…</color>` tags
      'jest-serializer-ansi-escapes',
      // Serializes react-helmet-async output predictably.
      'jest-serializer-react-helmet-async',
      // BOTTOM: applied first
    ],
  },
});
