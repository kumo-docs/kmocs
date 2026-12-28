/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type {RcFile} from 'syncpack';

export default {
  source: [
    'package.json',
    'packages/*/package.json',
    'website/package.json',
    'argos/package.json',
    'admin/scripts/package.json',
    'packages/create-kumodocs/templates/*/package.json',
  ],

  semverGroups: [
    {
      label: 'Use ~ for TypeScript monorepo root and init templates',
      // We temporarily use a Dual TypeScript 6 + 7 setup
      // See https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/#running-side-by-side-with-typescript-6.0
      //  TODO remove once TS-ESLint add TS 7 support
      //   https://github.com/typescript-eslint/typescript-eslint/issues/10940
      dependencies: ['typescript', '@typescript/native'],
      range: '~',
    },
  ],

  versionGroups: [
    {
      // We temporarily use a Dual TypeScript 6 + 7 setup
      // See https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/#running-side-by-side-with-typescript-6.0
      //  TODO remove once TS-ESLint add TS 7 support
      //   https://github.com/typescript-eslint/typescript-eslint/issues/10940
      label: 'Dual TypeScript 6 + 7 setup, installed through npm aliases',
      dependencies: ['typescript', '@typescript/native'],
      specifierTypes: ['alias'],
    },

    {
      label: 'Ignore broad ESLint peerDep range in ESLint plugin',
      packages: ['@kumodocs/eslint-plugin'],
      dependencyTypes: ['peer'],
      dependencies: ['eslint'],
      isIgnored: true,
    },

    {
      label: 'Ignore >= TS range in @kumodocs/tsconfig',
      packages: ['@kumodocs/tsconfig'],
      dependencyTypes: ['peer'],
      isIgnored: true,
    },

    {
      label:
        'Internal @kumodocs/* monorepo packages use the workspace:* protocol',
      dependencies: [
        '@kumodocs/**',
        'create-kumodocs',
        '@kumodocs/stylelint-copyright',

        // These are not monorepo packages
        '!@docusaurus/responsive-loader',
      ],
      // Skip the "local" dependency type, which is each monorepo package's
      // own "version" field (e.g. "version": "0.6.2" in its package.json).
      // It can't be pinned to workspace:*, and since syncpack v15 including
      // it prints a RefuseToPinLocal warning for every internal package.
      dependencyTypes: ['!local'],
      pinVersion: 'workspace:*',
    },

    {
      label:
        "Templates can't use catalogs, lintCatalogs.js checks their versions against the catalogs",
      packages: [
        'docusaurus-classic-template',
        'docusaurus-classic-typescript-template',
      ],
      isIgnored: true,
    },

    {
      // Runtime dependencies use the default catalog ("catalog:")
      // Dev-only dependencies use the dev catalog ("catalog:dev")
      // lintCatalogs.js checks the catalogs content
      label: 'All the other dependencies must use a pnpm catalog',
      dependencyTypes: ['prod', 'dev', 'peer'],
      policy: 'catalog',
    },
  ],
} satisfies RcFile;
