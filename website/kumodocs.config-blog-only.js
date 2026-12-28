/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** @type {import('@kumodocs/types').Config} */
export default {
  title: 'Kumodocs blog only!',
  tagline: 'Build optimized websites quickly, focus on your content',
  organizationName: 'meta',
  projectName: 'kumodocs',
  baseUrl: '/blog-only/',
  url: 'https://kumodocs.io',
  // We can only warn now, since we have blog pages linking to non-blog pages...
  onBrokenLinks: 'warn',
  favicon: 'img/kumodocs.ico',
  themes: ['live-codeblock'],
  plugins: ['ideal-image'],
  presets: [
    [
      'classic',
      {
        docs: false,
        pages: false,
        blog: {
          routeBasePath: '/',
          path: 'blog',
          editUrl: 'https://github.com/kumo-docs/kumodocs/edit/main/website/',
          postsPerPage: 3,
          feedOptions: {
            type: 'all',
            copyright: `Copyright © ${new Date().getFullYear()} Facebook, Inc.`,
          },
        },
        theme: {
          customCss: './src/css/custom.css',
        },
      },
    ],
  ],
  themeConfig: {
    image: 'img/kumodocs-social-card.jpg',
    algolia: {
      appId: 'X1Z85QJPUV',
      apiKey: 'bf7211c161e8205da2f933a02534105a',
      indices: ['kumodocs-2'],
      contextualSearch: true,
    },
    navbar: {
      hideOnScroll: true,
      title: 'Kumodocs',
      logo: {
        alt: 'Kumodocs Logo',
        src: 'img/kumodocs.svg',
        srcDark: 'img/kumodocs_keytar.svg',
      },
    },
  },
};
