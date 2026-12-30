/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import path from 'node:path';
import RecmaMDXDisplayName from 'recma-mdx-displayname';
import htmlPlayground from '../src/remark/htmlPlayground';
import {isArgosBuild} from './argosBuild';
import {githubBranch} from '../githubBranch';
import type {PluginConfig, Plugin} from '@kumodocs/types';
import type {Options as DocsOptions} from '@kumodocs/plugin-content-docs';
import type {Options as BlogOptions} from '@kumodocs/plugin-content-blog';
import type {Options as PageOptions} from '@kumodocs/plugin-content-pages';

// By default, we don't want to run "git log" commands on i18n sites
// This makes localized sites build much slower on Netlify
// See also https://github.com/kumo-docs/kumodocs/issues/11208
// TODO duplicated :/
const showLastUpdate = process.env.DOCUSAURUS_CURRENT_LOCALE === 'en';

export function dogfoodingTransformFrontMatter(frontMatter: {
  [key: string]: unknown;
}): {[key: string]: unknown} {
  if (frontMatter.force_unlisted_parseFrontMatter_test === true) {
    return {...frontMatter, unlisted: true};
  }
  return frontMatter;
}

export const dogfoodingThemeInstances: PluginConfig[] = [
  function swizzleThemeTests(): Plugin {
    return {
      name: 'swizzle-theme-tests',
      getThemePath: () => './_swizzle_theme_tests/src/theme',
    };
  },
];

export const dogfoodingPluginInstances: PluginConfig[] = [
  [
    'content-docs', // Shorthand
    {
      id: 'docs-tests',
      routeBasePath: '/tests/docs',
      sidebarPath: '_dogfooding/docs-tests-sidebars.js',
      editUrl: `https://github.com/kumo-docs/kumodocs/edit/${githubBranch}/website/`,
      versions: {
        current: {
          noIndex: !isArgosBuild,
        },
      },
      onInlineTags: 'warn',
      tags: 'tags.yml',
      recmaPlugins: [
        [
          RecmaMDXDisplayName,
          (vfile: {path: string}) =>
            `MDXContent(${path.relative(process.cwd(), vfile.path)})`,
        ],
      ],

      // Using a _ prefix to test against an edge case regarding MDX partials: https://github.com/kumo-docs/kumodocs/discussions/5181#discussioncomment-1018079
      path: '_dogfooding/_docs tests',
      showLastUpdateTime: showLastUpdate,
      showLastUpdateAuthor: showLastUpdate,
      sidebarItemsGenerator(args) {
        return args.defaultSidebarItemsGenerator({
          ...args,
          isCategoryIndex({fileName, directories}) {
            const eligibleDocIndexNames = [
              'index',
              'readme',
              directories[0]!.toLowerCase(),
              'intro',
            ];
            return eligibleDocIndexNames.includes(fileName.toLowerCase());
          },
        });
      },
    } satisfies DocsOptions,
  ],

  [
    'content-docs',
    {
      id: 'multi-root-tests',
      path: '_dogfooding/_multi-root tests',
      routeBasePath: '/tests/multi-root',
      editUrl: `https://github.com/kumo-docs/kumodocs/edit/${githubBranch}/website/`,
      versions: {
        current: {
          noIndex: !isArgosBuild,
        },
      },
    } satisfies DocsOptions,
  ],

  [
    'content-docs',
    {
      id: 'infima',
      path: 'infima',
      routeBasePath: '/infima',
      editUrl: `https://github.com/kumo-docs/kumodocs/edit/${githubBranch}/website/`,
      versions: {
        current: {
          noIndex: !isArgosBuild,
        },
      },
      remarkPlugins: [htmlPlayground],
    } satisfies DocsOptions,
  ],

  [
    '@kumodocs/plugin-content-blog', // Longhand
    /** @type {import('@kumodocs/plugin-content-blog').Options} */
    {
      id: 'blog-tests',
      path: '_dogfooding/_blog tests',
      routeBasePath: '/tests/blog',
      editUrl: `https://github.com/kumo-docs/kumodocs/edit/${githubBranch}/website/`,
      postsPerPage: 3,
      blogSidebarCount: 'ALL',
      feedOptions: {
        type: 'all',
        title: 'Kumodocs Tests Blog',
        copyright: `Copyright © ${new Date().getFullYear()} Facebook, Inc.`,
        xslt: {
          rss: 'custom-rss.xsl',
          atom: 'custom-atom.xsl',
        },
      },
      readingTime: ({content, frontMatter, defaultReadingTime}) =>
        frontMatter.hide_reading_time
          ? undefined
          : defaultReadingTime({
              content,
              locale: 'en',
              options: {wordsPerMinute: 5},
            }),
      onInlineTags: 'warn',
      onInlineAuthors: 'ignore',
      onUntruncatedBlogPosts: 'ignore',
      tags: 'tags.yml',
    } satisfies BlogOptions,
  ],

  [
    require.resolve('@kumodocs/plugin-content-pages'), // Full path
    {
      id: 'pages-tests',
      path: '_dogfooding/_pages tests',
      routeBasePath: '/tests/pages',
      showLastUpdateTime: showLastUpdate,
      showLastUpdateAuthor: showLastUpdate,
      editUrl: ({pagesPath}) =>
        `https://github.com/kumo-docs/kumodocs/edit/${githubBranch}/website/_dogfooding/_pages tests/${pagesPath}`,
    } satisfies PageOptions,
  ],

  function clientModuleTestPlugin(): Plugin {
    return {
      name: 'client-module-test-plugin',
      getClientModules() {
        return [
          require.resolve('./clientModuleExample.ts'),
          require.resolve('./clientModuleCSS.css'),
          require.resolve('./migrateStorageNamespace.ts'),
        ];
      },
    };
  },
];

export const dogfoodingRedirects: {from: string[]; to: string}[] = [
  {
    from: ['/home/'],
    to: '/',
  },
  {
    from: ['/home/qs'],
    to: '/?a=1',
  },
  {
    from: ['/home/anchor'],
    to: '/#anchor',
  },
  {
    from: ['/home/absolute'],
    to: 'https://kumodocs.io/',
  },
  {
    from: ['/home/absolute/qs'],
    to: 'https://kumodocs.io/?a=1',
  },
  {
    from: ['/home/absolute/anchor'],
    to: 'https://kumodocs.io/#anchor',
  },
];
