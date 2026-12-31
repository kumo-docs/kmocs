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
  PropSidebarItem,
} from '@kumodocs/plugin-content-docs';
import type {
  GlobalVersion,
  GlobalSidebar,
  GlobalDoc,
  GlobalDirectoryListing,
} from '@kumodocs/plugin-content-docs/client';
import type {Sidebars} from './sidebars/types';
import type {RegistryDirectory} from './registry/types';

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
    directoryListings: getDirectoryListings(version),
  };
}

function getParentDirectory(
  directory: string,
  rootDirectory: string,
): string | undefined {
  if (directory === rootDirectory) {
    return undefined;
  }
  const parent = directory.split('/').slice(0, -1).join('/');
  if (!parent) {
    return rootDirectory === '.' ? undefined : rootDirectory;
  }
  return parent;
}

export function getDirectoryListings(
  version: FullVersion,
): GlobalDirectoryListing[] {
  const docsById = new Map(version.docs.map((doc) => [doc.id, doc]));
  const draftIds = new Set(version.drafts.map((doc) => doc.id));
  const generatedPermalinks = new Set(
    version.categoryGeneratedIndices.map((index) => index.permalink),
  );

  return version.registry.directories.flatMap((directory) => {
    const indexPath =
      directory.indexHtmlUrl ??
      (generatedPermalinks.has(directory.htmlUrl)
        ? directory.htmlUrl
        : undefined);
    if (!indexPath) {
      return [];
    }
    return [
      {
        path: indexPath,
        items: getDirectDirectoryListingItems({
          version,
          directory,
          docsById,
          draftIds,
          generatedPermalinks,
        }),
      },
    ];
  });
}

function getDirectDirectoryListingItems({
  version,
  directory,
  docsById,
  draftIds,
  generatedPermalinks,
}: {
  version: FullVersion;
  directory: RegistryDirectory;
  docsById: Map<string, DocMetadata>;
  draftIds: Set<string>;
  generatedPermalinks: Set<string>;
}): PropSidebarItem[] {
  const root = version.registry.roots.find(
    (entry) => entry.id === directory.rootId,
  );
  if (!root) {
    return [];
  }

  const childDirectories = version.registry.directories.filter(
    (entry) =>
      entry.rootId === directory.rootId &&
      entry.sidebarIncluded &&
      getParentDirectory(entry.directory, root.directory) ===
        directory.directory,
  );
  const childDocuments = version.registry.documents.filter((document) => {
    if (
      document.rootId !== directory.rootId ||
      document.directory !== directory.directory ||
      document.isDirectoryIndex ||
      document.draft ||
      draftIds.has(document.id) ||
      !document.sidebarIncluded
    ) {
      return false;
    }
    const doc = docsById.get(document.id);
    return Boolean(doc) && !doc?.unlisted;
  });

  const directoryItems: PropSidebarItem[] = childDirectories.flatMap(
    (childDirectory) => {
      const href =
        childDirectory.indexHtmlUrl ??
        (generatedPermalinks.has(childDirectory.htmlUrl)
          ? childDirectory.htmlUrl
          : version.registry.documents.find(
              (document) =>
                document.rootId === childDirectory.rootId &&
                document.directory === childDirectory.directory &&
                !document.draft &&
                !draftIds.has(document.id) &&
                document.sidebarIncluded,
            )?.htmlUrl);
      if (!href) {
        return [];
      }
      return [
        {
          type: 'link',
          label:
            childDirectory.metadata?.label ??
            childDirectory.metadata?.title ??
            childDirectory.directory.split('/').at(-1) ??
            childDirectory.directory,
          href,
        },
      ];
    },
  );

  const documentItems: PropSidebarItem[] = childDocuments.flatMap(
    (document) => {
      const doc = docsById.get(document.id);
      if (!doc) {
        return [];
      }
      return [
        {
          type: 'link',
          label: doc.frontMatter.sidebar_label ?? doc.title,
          href: document.htmlUrl,
          docId: document.id,
          unlisted: doc.unlisted,
        },
      ];
    },
  );

  return [...directoryItems, ...documentItems];
}

export function toGlobalDataNavbarRoots(
  version: FullVersion,
  options: {baseUrl: string; routeBasePath: string},
): ReturnType<typeof toNavbarRoots> {
  const registeredIndexUrls = [
    ...version.docs
      .filter((doc) =>
        version.registry.documents.some(
          (document) => document.id === doc.id && document.isDirectoryIndex,
        ),
      )
      .map((doc) => doc.permalink),
    ...version.categoryGeneratedIndices.map((index) => index.permalink),
  ];
  return toNavbarRoots({
    registry: version.registry,
    baseUrl: options.baseUrl,
    versionPath: version.path,
    routeBasePath: options.routeBasePath,
    registeredIndexUrls,
  });
}
