/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {describe, expect, it} from 'vitest';
import path from 'node:path';
import {loadContext} from '@kumodocs/core/src/server/site';
import {normalizePluginOptions} from '@kumodocs/utils-validation';
import pluginContentDocs from '../index';
import {validateOptions} from '../options';
import {getActivePlugin, getActiveVersion} from '../client/docsClientUtils';
import {toFullVersion} from '../versions/version';
import type {Validate} from '@kumodocs/types';
import type {Options, PluginOptions} from '@kumodocs/plugin-content-docs';
import type {GlobalPluginData} from '@kumodocs/plugin-content-docs/client';
import type {SidebarItem} from '../sidebars/types';

const siteDir = path.join(__dirname, '__fixtures__', 'multi-root-site');

async function loadMultiRootSite({
  sidebarPath,
}: {
  sidebarPath?: string;
} = {}) {
  const context = await loadContext({siteDir});
  const plugin = await pluginContentDocs(
    context,
    validateOptions({
      validate: normalizePluginOptions as Validate<Options, PluginOptions>,
      options: {
        sidebarPath,
      },
    }),
  );
  const content = await plugin.loadContent!();
  const addedRoutes: {path: string; sidebar?: string}[] = [];
  let globalData: GlobalPluginData | undefined;

  await plugin.contentLoaded!({
    content,
    actions: {
      addRoute: (route) => {
        addedRoutes.push(route);
      },
      createData: async (name) => name,
      setGlobalData: (data) => {
        globalData = data as GlobalPluginData;
      },
    },
  });

  return {
    version: content.loadedVersions[0]!,
    routes: addedRoutes,
    globalData: globalData!,
  };
}

function collectSidebarDocIds(items: SidebarItem[]): string[] {
  return items.flatMap((item) => {
    if (item.type === 'doc' || item.type === 'ref') {
      return [item.id];
    }
    if (item.type === 'category') {
      return collectSidebarDocIds(item.items);
    }
    return [];
  });
}

function collectRoutePaths(
  routes: {path: string; routes?: {path: string; routes?: unknown[]}[]}[],
): string[] {
  return routes.flatMap((route) => [
    route.path,
    ...collectRoutePaths(
      (route.routes ?? []) as {
        path: string;
        routes?: {path: string; routes?: unknown[]}[];
      }[],
    ),
  ]);
}

describe('multi-root Phase 2', () => {
  it('serves HTML routes from registry URLs and keeps excluded docs reachable', async () => {
    const {version} = await loadMultiRootSite();
    const permalinks = Object.fromEntries(
      version.docs.map((doc) => [doc.id, doc.permalink]),
    );

    expect(permalinks).toMatchObject({
      'application/index': '/application/',
      'application/installation': '/application/installation',
      'application/excluded': '/application/excluded',
      'application/hidden/secret': '/application/hidden/secret',
      'application/hidden/visible': '/application/hidden/visible',
      'guides/index': '/guides/',
      'api/index': '/api/',
    });

    const excluded = version.registry.documents.find(
      (document) => document.id === 'application/excluded',
    );
    expect(excluded).toMatchObject({
      htmlUrl: '/application/excluded',
      rawUrl: '/application/excluded.md',
      sidebarIncluded: false,
    });
  });

  it('generates Navbar roots from metadata, order, and root autoInclude', async () => {
    const {globalData} = await loadMultiRootSite();

    expect(globalData.navbarRoots).toEqual([
      {
        id: 'application',
        label: 'Application',
        path: '/application/',
        activeBasePath: '/application',
      },
      {
        id: 'api',
        label: 'API',
        path: '/api/',
        activeBasePath: '/api',
      },
    ]);
    expect(globalData.navbarRoots?.some((root) => root.id === 'guides')).toBe(
      false,
    );
  });

  it('matches the active plugin, version, and Navbar root from the current document', async () => {
    const {globalData} = await loadMultiRootSite();
    const pluginData = {default: globalData};

    expect(
      getActivePlugin(pluginData, '/application/installation')?.pluginId,
    ).toBe('default');
    expect(
      getActiveVersion(globalData, '/application/installation')?.name,
    ).toBe('current');
    expect(
      globalData.navbarRoots?.find((root) =>
        '/application/installation'.startsWith(root.activeBasePath),
      )?.id,
    ).toBe('application');
    expect(getActivePlugin(pluginData, '/guides/')?.pluginId).toBe('default');
  });

  it('generates one filesystem Sidebar per root and applies autoInclude', async () => {
    const {version} = await loadMultiRootSite();

    expect(Object.keys(version.sidebars).sort()).toEqual([
      'api',
      'application',
      'application/hidden',
      'guides',
    ]);

    const applicationIds = collectSidebarDocIds(
      version.sidebars.application ?? [],
    );
    expect(applicationIds).toEqual(
      expect.arrayContaining([
        'application/installation',
        'application/hidden/visible',
      ]),
    );
    expect(applicationIds).not.toContain('application/index');
    expect(
      collectSidebarDocIds(version.sidebars['application/hidden'] ?? []),
    ).toEqual(['application/hidden/visible']);
    expect(applicationIds).not.toContain('application/excluded');
    expect(applicationIds).not.toContain('application/hidden/secret');
    expect(applicationIds).not.toContain('guides/index');

    const applicationDoc = version.docs.find(
      (doc) => doc.id === 'application/installation',
    );
    expect(applicationDoc?.permalink).toBe('/application/installation');

    const fullVersion = toFullVersion(version);
    expect(
      fullVersion.docs.find((doc) => doc.id === 'application/installation')
        ?.sidebar,
    ).toBe('application');
    expect(
      fullVersion.docs.find((doc) => doc.id === 'guides/index')?.sidebar,
    ).toBe('guides');
  });

  it('creates HTML routes for each root, including excluded documents', async () => {
    const {routes} = await loadMultiRootSite();
    const routePaths = collectRoutePaths(routes);

    expect(routePaths).toEqual(
      expect.arrayContaining([
        '/application',
        '/application/',
        '/application/installation',
        '/application/excluded',
        '/application/hidden/secret',
        '/guides',
        '/guides/',
        '/api',
        '/api/',
      ]),
    );
  });

  it('renders only the configured Sidebar when sidebarPath is set', async () => {
    const {version} = await loadMultiRootSite({
      sidebarPath: path.join(siteDir, 'sidebars.js'),
    });

    expect(Object.keys(version.sidebars)).toEqual(['docs']);
    expect(collectSidebarDocIds(version.sidebars.docs ?? [])).toEqual([
      'application/index',
    ]);
    expect(version.sidebars.application).toBeUndefined();
  });

  it('uses explicit root indexes and does not generate automatic root indexes', async () => {
    const {version} = await loadMultiRootSite();
    const fullVersion = toFullVersion(version);

    expect(
      version.registry.roots.map((root) => root.indexDocId).sort(),
    ).toEqual(['api/index', 'application/index', 'guides/index']);
    expect(fullVersion.categoryGeneratedIndices).toEqual([]);
  });

  it('keeps navbar root links on registered index URLs', async () => {
    const {globalData} = await loadMultiRootSite();

    expect(globalData.navbarRoots?.map((root) => root.path)).toEqual([
      '/application/',
      '/api/',
    ]);
    expect(
      globalData.navbarRoots?.some((root) => root.path === '/community'),
    ).toBe(false);
  });

  it('registers each root index route once', async () => {
    const {routes} = await loadMultiRootSite();
    const routePaths = collectRoutePaths(routes);

    expect(
      routePaths.filter((routePath) => routePath === '/api/'),
    ).toHaveLength(1);
    expect(
      routePaths.filter((routePath) => routePath === '/application/'),
    ).toHaveLength(1);
  });

  it('lists only direct registry children on a directory index page', async () => {
    const {version, globalData} = await loadMultiRootSite();
    const listing = globalData.versions[0]?.directoryListings?.find(
      (entry) => entry.path === '/application/',
    );
    const draftIds = new Set(version.drafts.map((doc) => doc.id));
    const expectedLabels = version.registry.documents
      .filter(
        (document) =>
          document.directory === 'application' &&
          !document.isDirectoryIndex &&
          document.sidebarIncluded &&
          !document.draft &&
          !draftIds.has(document.id),
      )
      .map((document) => {
        const doc = version.docs.find((entry) => entry.id === document.id);
        return doc?.title ?? document.id;
      });

    expect(listing?.items.map((item) => item.label)).toEqual(expectedLabels);
    expect(
      listing?.items.some(
        (item) =>
          item.label === 'Visible' ||
          item.label === 'Secret' ||
          item.label === 'Excluded',
      ),
    ).toBe(false);
  });

  it('does not disable explicit root index routes when a custom Sidebar is configured', async () => {
    const {version, routes} = await loadMultiRootSite({
      sidebarPath: path.join(siteDir, 'sidebars.js'),
    });
    const fullVersion = toFullVersion(version);
    const routePaths = collectRoutePaths(routes);

    expect(
      version.registry.roots.every((root) => Boolean(root.indexDocId)),
    ).toBe(true);
    expect(fullVersion.categoryGeneratedIndices).toEqual([]);
    expect(
      routePaths.filter((routePath) => routePath === '/application/'),
    ).toHaveLength(1);
  });
});
