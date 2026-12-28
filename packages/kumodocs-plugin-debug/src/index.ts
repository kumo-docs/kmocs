/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {normalizeUrl} from '@kumodocs/utils';
import type {LoadContext, Plugin} from '@kumodocs/types';

export default function pluginDebug({
  siteConfig: {baseUrl},
}: LoadContext): Plugin<undefined> {
  return {
    name: 'kumodocs-plugin-debug',

    getThemePath() {
      return '../lib/theme';
    },
    getTypeScriptThemePath() {
      return '../src/theme';
    },

    async allContentLoaded({actions: {addRoute}, allContent}) {
      // Home is config (duplicate for now)
      addRoute({
        path: normalizeUrl([baseUrl, '__kumodocs/debug']),
        component: '@theme/DebugConfig',
        exact: true,
      });

      addRoute({
        path: normalizeUrl([baseUrl, '__kumodocs/debug/config']),
        component: '@theme/DebugConfig',
        exact: true,
      });

      addRoute({
        path: normalizeUrl([baseUrl, '__kumodocs/debug/metadata']),
        component: '@theme/DebugSiteMetadata',
        exact: true,
      });

      addRoute({
        path: normalizeUrl([baseUrl, '__kumodocs/debug/registry']),
        component: '@theme/DebugRegistry',
        exact: true,
      });

      addRoute({
        path: normalizeUrl([baseUrl, '__kumodocs/debug/routes']),
        component: '@theme/DebugRoutes',
        exact: true,
      });

      addRoute({
        path: normalizeUrl([baseUrl, '__kumodocs/debug/content']),
        component: '@theme/DebugContent',
        exact: true,
        props: {
          allContent,
        },
      });

      addRoute({
        path: normalizeUrl([baseUrl, '__kumodocs/debug/globalData']),
        component: '@theme/DebugGlobalData',
        exact: true,
      });
    },
  };
}
