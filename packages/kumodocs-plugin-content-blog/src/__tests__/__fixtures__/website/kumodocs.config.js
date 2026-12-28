/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

module.exports = {
  title: 'Kumodocs blog website fixture',
  tagline: 'Build optimized websites quickly, focus on your content',
  organizationName: 'facebook',
  projectName: 'kumodocs',
  baseUrl: '/',
  url: 'https://kumodocs.io',
  onBrokenLinks: 'throw',
  favicon: 'img/kumodocs.ico',
  presets: [
    [
      'classic',
      {
        docs: false,
        pages: {},
        blog: {
          routeBasePath: '/blog/',
          path: 'blog',
          editUrl: 'https://github.com/kumo-docs/kumodocs/edit/main/website/',
          postsPerPage: 3,
          feedOptions: {
            type: 'all',
            copyright: `Copyright`,
          },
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
