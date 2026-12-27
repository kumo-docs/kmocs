/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

module.exports = function preset(context, opts = {}) {
  return {
    themes: [
      ['@kumodocs/theme-live-codeblock', opts.codeblock],
      ['@kumodocs/theme-algolia', opts.algolia],
    ],
  };
};
