/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {name, version} from '../package.json';

import rules from './rules';

const plugin = {
  meta: {name, version, namespace: '@kumodocs'},
  rules,
};

const rulesRecommended = {
  '@kumodocs/string-literal-i18n-messages': 'error',
  '@kumodocs/no-html-links': 'warn',
  '@kumodocs/prefer-docusaurus-heading': 'warn',
};

const rulesAll = {
  '@kumodocs/string-literal-i18n-messages': 'error',
  '@kumodocs/no-untranslated-text': 'warn',
  '@kumodocs/no-html-links': 'warn',
  '@kumodocs/prefer-docusaurus-heading': 'warn',
};

// Supports both legacy/flat configs:
// https://eslint.org/docs/latest/extend/plugins#backwards-compatibility-for-legacy-configs
const compatPlugin = {
  ...plugin,
  configs: {
    recommended: {
      plugins: ['@kumodocs'],
      rules: rulesRecommended,
    },
    all: {
      plugins: ['@kumodocs'],
      rules: rulesAll,
    },
    flat: {
      recommended: {
        plugins: {
          '@kumodocs': plugin,
        },
        rules: rulesRecommended,
      },
      all: {
        plugins: {
          '@kumodocs': plugin,
        },
        rules: rulesAll,
      },
    },
  },
};

// @ts-expect-error: TODO try to remove later
export = compatPlugin;
