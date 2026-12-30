/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import _ from 'lodash';
import {getMainDocId} from './docs';
import {toSidebarsProp} from './props';
import {getRegistryRootPaths, toNavbarRoots} from './registry/navbar';
import type {FullVersion} from './types';
import type {
  CategoryGeneratedIndexMetadata,
  DocMetadata,
} from '@kumodocs/plugin-content-docs';
import type {
  GlobalVersion,
  GlobalSidebar,
  GlobalDoc,
} from '@kumodocs/plugin-content-docs/client';
import type {Sidebars} from './sidebars/types';

function toGlobalDataDoc(doc: DocMetadata): GlobalDoc {
  return {
    id: doc.id,
    path: doc.permalink,

    // optimize global data size: do not add unlisted: false/undefined
    ...(doc.unlisted && {unlisted: doc.unlisted}),

    // TODO optimize size? remove attribute when no sidebar (breaking change?)
    sidebar: doc.sidebar,
  };
}

function toGlobalDataGeneratedIndex(
  doc: CategoryGeneratedIndexMetadata,
): GlobalDoc {
  return {
    id: doc.slug,
    path: doc.permalink,
    sidebar: doc.sidebar,
  };
}

function getGeneratedSidebarDirectoryLink(
  version: FullVersion,
  sidebarId: string,
): {label: string; path: string} | undefined {
  if (
    typeof version.sidebarFilePath === 'string' ||
    version.sidebarFilePath === false
  ) {
    return undefined;
  }
  const root =
    version.registry.mode === 'multi-root'
      ? version.registry.roots.find((entry) => entry.id === sidebarId)
      : version.registry.roots[0];
  if (!root) {
    return undefined;
  }
  return {
    label: root.label,
    path: root.indexHtmlUrl ?? root.htmlUrl,
  };
}

function toGlobalSidebars(
  sidebars: Sidebars,
  version: FullVersion,
): {[sidebarId: string]: GlobalSidebar} {
  return _.mapValues(sidebars, (sidebar, sidebarId) => {
    const firstLink = version.sidebarsUtils.getFirstLink(sidebarId);
    const directoryLink = getGeneratedSidebarDirectoryLink(version, sidebarId);
    if (!firstLink && !directoryLink) {
      return {};
    }
    return {
      items: toSidebarsProp(version)[sidebarId],
      link: directoryLink ?? {
        path:
          firstLink!.type === 'generated-index'
            ? firstLink!.permalink
            : version.docs.find((doc) => doc.id === firstLink!.id)!.permalink,
        label: firstLink!.label,
      },
    };
  });
}

export function toGlobalDataVersion(
  version: FullVersion,
  options: {baseUrl: string; routeBasePath: string},
): GlobalVersion {
  const rootPaths = getRegistryRootPaths({
    registry: version.registry,
    baseUrl: options.baseUrl,
    versionPath: version.path,
    routeBasePath: options.routeBasePath,
  });

  return {
    name: version.versionName,
    label: version.label,
    isLast: version.isLast,
    path: version.path,
    mainDocId: getMainDocId(version),
    docs: version.docs
      .map(toGlobalDataDoc)
      .concat(version.categoryGeneratedIndices.map(toGlobalDataGeneratedIndex)),
    draftIds: version.drafts.map((doc) => doc.id),
    sidebars: toGlobalSidebars(version.sidebars, version),
    ...(rootPaths.length > 0 && {rootPaths}),
    roots: version.registry.roots.map((root) => ({
      id: root.id,
      path: root.htmlUrl,
      ...(root.indexHtmlUrl && {indexPath: root.indexHtmlUrl}),
    })),
    indexPaths: version.registry.directories.flatMap((directory) =>
      directory.indexHtmlUrl ? [directory.indexHtmlUrl] : [],
    ),
  };
}

export function toGlobalDataNavbarRoots(
  version: FullVersion,
  options: {baseUrl: string; routeBasePath: string},
): ReturnType<typeof toNavbarRoots> {
  return toNavbarRoots({
    registry: version.registry,
    baseUrl: options.baseUrl,
    versionPath: version.path,
    routeBasePath: options.routeBasePath,
  });
}
