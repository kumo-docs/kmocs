/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type {Options as DocsPluginOptions} from '@kumodocs/plugin-content-docs';
import type {Options as BlogPluginOptions} from '@kumodocs/plugin-content-blog';
import type {Options as PagesPluginOptions} from '@kumodocs/plugin-content-pages';
import type {Options as SitemapPluginOptions} from '@kumodocs/plugin-sitemap';
import type {Options as SVGRPluginOptions} from '@kumodocs/plugin-svgr';
import type {Options as GtagPluginOptions} from '@kumodocs/plugin-google-gtag';
import type {Options as GTMPluginOptions} from '@kumodocs/plugin-google-tag-manager';
import type {Options as CssCascadeLayersPluginOptions} from '@kumodocs/plugin-css-cascade-layers';
import type {Options as ThemeOptions} from '@kumodocs/theme-classic';
import type {ThemeConfig as BaseThemeConfig} from '@kumodocs/types';
import type {UserThemeConfig as ClassicThemeConfig} from '@kumodocs/theme-common';
import type {UserThemeConfig as AlgoliaThemeConfig} from '@kumodocs/theme-search-algolia';

export type Options = {
  /**
   * Options for `@kumodocs/plugin-debug`. Use `false` to disable, or `true`
   * to enable even in production.
   */
  debug?: boolean;
  /** Options for `@kumodocs/plugin-content-docs`. Use `false` to disable. */
  docs?: false | DocsPluginOptions;
  /** Options for `@kumodocs/plugin-content-blog`. Use `false` to disable. */
  blog?: false | BlogPluginOptions;
  /** Options for `@kumodocs/plugin-content-pages`. Use `false` to disable. */
  pages?: false | PagesPluginOptions;
  /** Options for `@kumodocs/plugin-sitemap`. Use `false` to disable. */
  sitemap?: false | SitemapPluginOptions;
  /** Options for `@kumodocs/plugin-svgr`. Use `false` to disable. */
  svgr?: false | SVGRPluginOptions;
  /** Options for `@kumodocs/theme-classic`. */
  theme?: ThemeOptions;
  /**
   * Options for `@kumodocs/plugin-google-gtag`. Only enabled when the key
   * is present.
   */
  gtag?: GtagPluginOptions;
  googleTagManager?: GTMPluginOptions;
  /**
   * Options for `@kumodocs/plugin-css-cascade-layers`. Use `false` to
   * disable.
   */
  cssCascadeLayers?: false | CssCascadeLayersPluginOptions;
};

export type ThemeConfig = BaseThemeConfig &
  ClassicThemeConfig &
  AlgoliaThemeConfig;
