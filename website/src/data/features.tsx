/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type {ReactNode} from 'react';
import Translate, {translate} from '@kumodocs/Translate';

export type FeatureItem = {
  title: string;
  image: {
    src: string;
    width: number;
    height: number;
  };
  text: ReactNode;
};

const FEATURES: FeatureItem[] = [
  {
    title: translate({
      message: 'Metadata-Driven Documentation',
      id: 'homepage.features.metadata-driven.title',
    }),
    image: {
      src: '/img/undraw_typewriter.svg',
      width: 1009.54,
      height: 717.96,
    },
    text: (
      <Translate id="homepage.features.metadata-driven.text">
        Organize documentation with directory meta.json files. Control titles,
        order, and automatic inclusion from the same structure as the docs
        themselves.
      </Translate>
    ),
  },
  {
    title: translate({
      message: 'Multi-root Documentation',
      id: 'homepage.features.multi-root.title',
    }),
    image: {
      src: '/img/undraw_around_the_world.svg',
      width: 1137,
      height: 776.59,
    },
    text: (
      <Translate id="homepage.features.multi-root.text">
        Host several documentation roots in one website. Each root keeps its own
        public URL prefix, Navbar item, and Sidebar.
      </Translate>
    ),
  },
  {
    title: translate({
      message: 'Automatic Navigation',
      id: 'homepage.features.automatic-navigation.title',
    }),
    image: {
      src: '/img/undraw_react.svg',
      width: 1108,
      height: 731.18,
    },
    text: (
      <Translate id="homepage.features.automatic-navigation.text">
        Leave sidebarPath unset to generate defaultSidebar from the filesystem.
        The docs Sidebar shows the current directory Path and its direct
        children.
      </Translate>
    ),
  },
  {
    title: translate({
      message: 'Raw Markdown Delivery',
      id: 'homepage.features.raw-markdown.title',
    }),
    image: {
      src: '/img/undraw_version_control.svg',
      width: 1038.23,
      height: 693.31,
    },
    text: (
      <Translate id="homepage.features.raw-markdown.text">
        Every published page keeps its rendered HTML URL and a Raw Markdown or
        MDX URL. View Source opens the original document.
      </Translate>
    ),
  },
  {
    title: translate({
      message: 'AI Agent Ready',
      id: 'homepage.features.ai-agent-ready.title',
    }),
    image: {
      src: '/img/undraw_algolia.svg',
      width: 1137.97,
      height: 736.21,
    },
    text: (
      <Translate id="homepage.features.ai-agent-ready.text">
        Agents can read llms.txt, llms-full.txt, and Raw document URLs to
        discover and retrieve the published documentation set.
      </Translate>
    ),
  },
  {
    title: translate({
      message: 'React Customization',
      id: 'homepage.features.react-customization.title',
    }),
    image: {
      src: '/img/undraw_react.svg',
      width: 1108,
      height: 731.18,
    },
    text: (
      <Translate id="homepage.features.react-customization.text">
        Customize the site with React components, theme overrides, and MDX. The
        docs UI already includes Path, the table of contents, and View Source.
      </Translate>
    ),
  },
];

export default FEATURES;
