/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {getRootRoutePath} from './urls';
import type {DocumentRegistry, RegistryRoot} from './types';

export type NavbarRoot = {
  id: string;
  label: string;
  path: string;
  activeBasePath: string;
};

export function toNavbarRoots({
  registry,
  baseUrl,
  versionPath,
  routeBasePath,
}: {
  registry: DocumentRegistry;
  baseUrl: string;
  versionPath: string;
  routeBasePath: string;
}): NavbarRoot[] {
  if (registry.mode !== 'multi-root') {
    return [];
  }

  return registry.roots
    .filter((root) => root.navbarIncluded)
    .slice()
    .sort(compareNavbarRoots)
    .map((root) => {
      const activeBasePath = getRootRoutePath({
        baseUrl,
        rootBaseUrl: root.baseUrl,
        versionPath,
        routeBasePath,
      });
      return {
        id: root.id,
        label: root.label,
        path: getNavbarRootLandingPath({registry, root, activeBasePath}),
        activeBasePath,
      };
    });
}

export function getRegistryRootPaths({
  registry,
  baseUrl,
  versionPath,
  routeBasePath,
}: {
  registry: DocumentRegistry;
  baseUrl: string;
  versionPath: string;
  routeBasePath: string;
}): string[] {
  if (registry.mode !== 'multi-root') {
    return [];
  }
  return registry.roots.map((root) =>
    getRootRoutePath({
      baseUrl,
      rootBaseUrl: root.baseUrl,
      versionPath,
      routeBasePath,
    }),
  );
}

function getNavbarRootLandingPath({
  registry,
  root,
  activeBasePath,
}: {
  registry: DocumentRegistry;
  root: RegistryRoot;
  activeBasePath: string;
}): string {
  const rootDocuments = registry.documents.filter(
    (document) => document.rootId === root.id && !document.draft,
  );
  const indexDocument = rootDocuments.find(
    (document) =>
      document.isDirectoryIndex && document.directory === root.directory,
  );
  return indexDocument?.htmlUrl ?? rootDocuments[0]?.htmlUrl ?? activeBasePath;
}

function compareNavbarRoots(a: RegistryRoot, b: RegistryRoot): number {
  const orderA = a.order ?? Number.POSITIVE_INFINITY;
  const orderB = b.order ?? Number.POSITIVE_INFINITY;
  if (orderA !== orderB) {
    return orderA - orderB;
  }
  return a.label.localeCompare(b.label);
}
