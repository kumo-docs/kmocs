/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import _ from 'lodash';
import logger from '@kumodocs/logger';
import {
  docuHash,
  normalizeUrl,
  aliasedSitePathToRelativePath,
  groupTaggedItems,
  getTagVisibility,
} from '@kumodocs/utils';
import {
  toTagDocListProp,
  toTagsListTagsProp,
  toVersionMetadataProp,
} from './props';
import {getRootRoutePath} from './registry/urls';
import type {
  PluginContentLoadedActions,
  RouteConfig,
  RouteMetadata,
} from '@kumodocs/types';
import type {FullVersion, VersionTag, VersionTags} from './types';
import type {
  CategoryGeneratedIndexMetadata,
  DocMetadata,
  PluginOptions,
} from '@kumodocs/plugin-content-docs';

function createDocRouteMetadata(docMeta: DocMetadata): RouteMetadata {
  return {
    sourceFilePath: aliasedSitePathToRelativePath(docMeta.source),
    lastUpdatedAt: docMeta.lastUpdatedAt,
  };
}

async function buildVersionCategoryGeneratedIndexRoutes({
  version,
  options,
  docs = version.docs,
  categoryGeneratedIndices = version.categoryGeneratedIndices,
}: BuildVersionRoutesParam & {
  docs?: FullVersion['docs'];
  categoryGeneratedIndices?: FullVersion['categoryGeneratedIndices'];
}): Promise<RouteConfig[]> {
  async function buildCategoryGeneratedIndexRoute(
    categoryGeneratedIndex: CategoryGeneratedIndexMetadata,
  ): Promise<RouteConfig> {
    return {
      path: categoryGeneratedIndex.permalink,
      component: options.docCategoryGeneratedIndexComponent,
      exact: true,
      props: {
        categoryGeneratedIndex,
      },
      // Same as doc, this sidebar route attribute permits to associate this
      // subpage to the given sidebar
      ...(categoryGeneratedIndex.sidebar && {
        sidebar: categoryGeneratedIndex.sidebar,
      }),
    };
  }

  const registeredDocPermalinks = new Set(docs.map((doc) => doc.permalink));
  const seenPermalinks = new Set<string>();
  const uniqueGeneratedIndices = categoryGeneratedIndices.filter((index) => {
    if (
      registeredDocPermalinks.has(index.permalink) ||
      seenPermalinks.has(index.permalink)
    ) {
      return false;
    }
    seenPermalinks.add(index.permalink);
    return true;
  });

  return Promise.all(
    uniqueGeneratedIndices.map(buildCategoryGeneratedIndexRoute),
  );
}

async function buildVersionDocRoutes({
  version,
  actions,
  options,
  docs = version.docs,
}: BuildVersionRoutesParam & {
  docs?: FullVersion['docs'];
}): Promise<RouteConfig[]> {
  return Promise.all(
    docs.map(async (doc) => {
      await actions.createData(
        // Note that this created data path must be in sync with
        // metadataPath provided to mdx-loader.
        `${docuHash(doc.source)}.json`,
        doc,
      );

      const docRoute: RouteConfig = {
        path: doc.permalink,
        component: options.docItemComponent,
        exact: true,
        modules: {
          content: doc.source,
        },
        metadata: createDocRouteMetadata(doc),
        // Because the parent (DocRoot) comp need to access it easily
        // This permits to render the sidebar once without unmount/remount when
        // navigating (and preserve sidebar state)
        ...(doc.sidebar && {
          sidebar: doc.sidebar,
        }),
      };

      return docRoute;
    }),
  );
}

async function buildVersionSidebarRoute(
  param: BuildVersionRoutesParam & {
    path?: string;
    docs?: FullVersion['docs'];
    categoryGeneratedIndices?: FullVersion['categoryGeneratedIndices'];
  },
) {
  const [docRoutes, categoryGeneratedIndexRoutes] = await Promise.all([
    buildVersionDocRoutes(param),
    buildVersionCategoryGeneratedIndexRoutes(param),
  ]);
  const subRoutes = [...docRoutes, ...categoryGeneratedIndexRoutes];
  return {
    path: param.path ?? param.version.path,
    exact: false,
    component: param.options.docRootComponent,
    routes: subRoutes,
  };
}
function getVersionTags(docs: DocMetadata[]): VersionTags {
  const groups = groupTaggedItems(docs, (doc) => doc.tags);
  return _.mapValues(groups, ({tag, items: tagDocs}) => {
    const tagVisibility = getTagVisibility({
      items: tagDocs,
      isUnlisted: (item) => item.unlisted,
    });
    return {
      inline: tag.inline,
      label: tag.label,
      permalink: tag.permalink,
      description: tag.description,
      docIds: tagVisibility.listedItems.map((item) => item.id),
      unlisted: tagVisibility.unlisted,
    };
  });
}

async function buildVersionTagsRoutes(
  param: BuildVersionRoutesParam,
): Promise<RouteConfig[]> {
  const {version, options} = param;
  const versionTags = getVersionTags(version.docs);

  async function buildTagsListRoute(): Promise<RouteConfig | null> {
    const tags = toTagsListTagsProp(versionTags);
    // Don't create a tags list page if there's no tag
    if (tags.length === 0) {
      return null;
    }
    return {
      path: version.tagsPath,
      exact: true,
      component: options.docTagsListComponent,
      props: {
        tags,
      },
    };
  }

  async function buildTagDocListRoute(tag: VersionTag): Promise<RouteConfig> {
    return {
      path: tag.permalink,
      component: options.docTagDocListComponent,
      exact: true,
      props: {
        tag: toTagDocListProp({
          allTagsPath: version.tagsPath,
          tag,
          docs: version.docs,
        }),
      },
    };
  }

  const [tagsListRoute, allTagsDocListRoutes] = await Promise.all([
    buildTagsListRoute(),
    Promise.all(Object.values(versionTags).map(buildTagDocListRoute)),
  ]);

  return _.compact([tagsListRoute, ...allTagsDocListRoutes]);
}

type BuildVersionRoutesParam = Omit<BuildAllRoutesParam, 'versions'> & {
  version: FullVersion;
};

async function buildVersionRoutes(
  param: BuildVersionRoutesParam,
): Promise<RouteConfig[]> {
  const {version, options, actions, aliasedSource} = param;

  // The version metadata is provided to the whole version subtree through the
  // route context, see useDocsVersion()
  async function createVersionMetadataModule(): Promise<string> {
    const modulePath = await actions.createData(
      `version-${docuHash(version.versionName)}.json`,
      toVersionMetadataProp(options.id, version),
    );
    return aliasedSource(modulePath);
  }

  async function buildLegacyVersionRoute(
    versionMetadataModulePath: string,
  ): Promise<RouteConfig> {
    const [sidebarRoute, tagsRoutes] = await Promise.all([
      buildVersionSidebarRoute(param),
      buildVersionTagsRoutes(param),
    ]);
    return {
      path: version.path,
      exact: false,
      component: options.docVersionRootComponent,
      routes: [sidebarRoute, ...tagsRoutes],
      context: {
        docsVersion: versionMetadataModulePath,
      },
      priority: version.routePriority,
    };
  }

  async function buildMultiRootVersionRoutes(
    versionMetadataModulePath: string,
  ): Promise<RouteConfig[]> {
    const rootRoutes = await Promise.all(
      version.registry.roots.map(async (root) => {
        const rootPath = getRootRoutePath({
          baseUrl: param.baseUrl,
          rootBaseUrl: root.baseUrl,
          versionPath: version.path,
          routeBasePath: options.routeBasePath,
        });
        const rootDocIds = new Set(
          version.registry.documents
            .filter((document) => document.rootId === root.id)
            .map((document) => document.id),
        );
        const sidebarRoute = await buildVersionSidebarRoute({
          ...param,
          path: rootPath,
          docs: version.docs.filter((doc) => rootDocIds.has(doc.id)),
          categoryGeneratedIndices: version.categoryGeneratedIndices.filter(
            (index) =>
              index.permalink === rootPath ||
              index.permalink.startsWith(
                rootPath.endsWith('/') ? rootPath : `${rootPath}/`,
              ),
          ),
        });
        return {
          path: rootPath,
          exact: false,
          component: options.docsRootComponent,
          routes: [
            {
              path: rootPath,
              exact: false,
              component: options.docVersionRootComponent,
              routes: [sidebarRoute],
              context: {
                docsVersion: versionMetadataModulePath,
              },
              priority: version.routePriority,
            },
          ],
          priority: version.routePriority,
        };
      }),
    );

    const tagsRoutes = await buildVersionTagsRoutes(param);
    if (tagsRoutes.length === 0) {
      return rootRoutes;
    }
    return [
      ...rootRoutes,
      {
        path: version.path,
        exact: false,
        component: options.docsRootComponent,
        routes: [
          {
            path: version.path,
            exact: false,
            component: options.docVersionRootComponent,
            routes: tagsRoutes,
            context: {
              docsVersion: versionMetadataModulePath,
            },
            priority: version.routePriority,
          },
        ],
        priority: version.routePriority,
      },
    ];
  }

  async function doBuildVersionRoutes(): Promise<RouteConfig[]> {
    const versionMetadataModulePath = await createVersionMetadataModule();
    if (version.registry.mode === 'multi-root') {
      return buildMultiRootVersionRoutes(versionMetadataModulePath);
    }
    return [await buildLegacyVersionRoute(versionMetadataModulePath)];
  }

  try {
    return await doBuildVersionRoutes();
  } catch (err) {
    logger.error`Can't create version routes for version name=${version.versionName}`;
    throw err;
  }
}

type BuildAllRoutesParam = Omit<CreateAllRoutesParam, 'actions'> & {
  actions: Omit<PluginContentLoadedActions, 'addRoute' | 'setGlobalData'>;
};

// TODO we want this buildAllRoutes function to be easily testable
// Ideally, we should avoid side effects here (ie not injecting actions)
export async function buildAllRoutes(
  param: BuildAllRoutesParam,
): Promise<RouteConfig[]> {
  const versionRouteGroups = await Promise.all(
    param.versions.map((version) =>
      buildVersionRoutes({
        ...param,
        version,
      }),
    ),
  );
  const subRoutes = versionRouteGroups.flat();
  const multiRoot = param.versions.some(
    (version) => version.registry.mode === 'multi-root',
  );

  // Multi-root documents live at each root baseUrl, so they cannot stay under
  // routeBasePath. Legacy sites keep the shared parent route.
  if (multiRoot) {
    return subRoutes;
  }

  // all docs routes are wrapped under a single parent route, this ensures
  // the theme layout never unmounts/remounts when navigating between versions
  return [
    {
      path: normalizeUrl([param.baseUrl, param.options.routeBasePath]),
      exact: false,
      component: param.options.docsRootComponent,
      routes: subRoutes,
    },
  ];
}

type CreateAllRoutesParam = {
  baseUrl: string;
  versions: FullVersion[];
  options: PluginOptions;
  actions: PluginContentLoadedActions;
  aliasedSource: (str: string) => string;
};

export async function createAllRoutes(
  param: CreateAllRoutesParam,
): Promise<void> {
  const routes = await buildAllRoutes(param);
  routes.forEach(param.actions.addRoute);
}
