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
  registeredIndexUrls = [],
}: {
  registry: DocumentRegistry;
  baseUrl: string;
  versionPath: string;
  routeBasePath: string;
  registeredIndexUrls?: string[];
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
        path: getNavbarRootLandingPath({
          registry,
          root,
          activeBasePath,
          registeredIndexUrls,
        }),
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

function isRegisteredUrl(url: string, registeredUrls: string[]): boolean {
  return registeredUrls.some((registeredUrl) => {
    if (registeredUrl === url) {
      return true;
    }
    const left = registeredUrl.endsWith('/')
      ? registeredUrl.slice(0, -1)
      : registeredUrl;
    const right = url.endsWith('/') ? url.slice(0, -1) : url;
    return left === right;
  });
}

function getNavbarRootLandingPath({
  registry,
  root,
  activeBasePath,
  registeredIndexUrls,
}: {
  registry: DocumentRegistry;
  root: RegistryRoot;
  activeBasePath: string;
  registeredIndexUrls: string[];
}): string {
  if (
    root.indexHtmlUrl &&
    isRegisteredUrl(root.indexHtmlUrl, registeredIndexUrls)
  ) {
    return root.indexHtmlUrl;
  }
  if (isRegisteredUrl(root.htmlUrl, registeredIndexUrls)) {
    return root.htmlUrl;
  }
  const firstRegisteredDoc = registry.documents.find(
    (document) => document.rootId === root.id && !document.draft,
  );
  return firstRegisteredDoc?.htmlUrl ?? activeBasePath;
}

function compareNavbarRoots(a: RegistryRoot, b: RegistryRoot): number {
  const orderA = a.order ?? Number.POSITIVE_INFINITY;
  const orderB = b.order ?? Number.POSITIVE_INFINITY;
  if (orderA !== orderB) {
    return orderA - orderB;
  }
  return a.label.localeCompare(b.label);
}
