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

function toGlobalSidebars(
  sidebars: Sidebars,
  version: FullVersion,
): {[sidebarId: string]: GlobalSidebar} {
  return _.mapValues(sidebars, (sidebar, sidebarId) => {
    const firstLink = version.sidebarsUtils.getFirstLink(sidebarId);
    if (!firstLink) {
      return {};
    }
    return {
      items: toSidebarsProp(version)[sidebarId],
      link: {
        path:
          firstLink.type === 'generated-index'
            ? firstLink.permalink
            : version.docs.find((doc) => doc.id === firstLink.id)!.permalink,
        label: firstLink.label,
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
