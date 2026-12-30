/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import path from 'node:path';
import _ from 'lodash';
import {aliasedSitePathToRelativePath, createSlugger} from '@kumodocs/utils';
import {getTagsFile} from '@kumodocs/utils-validation';
import logger from '@kumodocs/logger';
import {
  createDocsByIdIndex,
  type DocEnv,
  processDocMetadata,
  readVersionDocs,
} from '../docs';
import {loadSidebars} from '../sidebars';
import {createSidebarsUtils} from '../sidebars/utils';
import {filterSidebarsByAutoInclude} from '../sidebars/inclusion';
import {buildDocumentRegistry} from '../registry';
import {applyRegistryToDocs} from '../registry/apply';
import {getRootRoutePath} from '../registry/urls';
import type {
  SidebarItem,
  SidebarItemCategory,
  Sidebars,
  SidebarProcessorParams,
} from '../sidebars/types';
import type {TagsFile} from '@kumodocs/utils';
import type {
  DocMetadataBase,
  LoadedVersion,
  PluginOptions,
  VersionMetadata,
} from '@kumodocs/plugin-content-docs';
import type {DocFile} from '../types';
import type {LoadContext} from '@kumodocs/types';
import type {DocumentRegistry} from '../registry/types';

type LoadVersionParams = {
  context: LoadContext;
  options: PluginOptions;
  versionMetadata: VersionMetadata;
  env: DocEnv;
};

function ensureNoDuplicateDocId(docs: DocMetadataBase[]): void {
  const duplicatesById = _.chain(docs)
    .sort((d1, d2) => {
      // Need to sort because glob order is non-deterministic
      // TODO maybe we should create a deterministic glob utils?
      //  see https://github.com/sindresorhus/globby/issues/131
      return d1.source.localeCompare(d2.source);
    })
    .groupBy((d) => d.id)
    .pickBy((group) => group.length > 1)
    .value();

  const duplicateIdEntries = Object.entries(duplicatesById);

  if (duplicateIdEntries.length) {
    const idMessages = duplicateIdEntries
      .map(([id, duplicateDocs]) => {
        return logger.interpolate`- code=${id} found in number=${
          duplicateDocs.length
        } docs:
  - ${duplicateDocs
    .map((d) => aliasedSitePathToRelativePath(d.source))
    .join('\n  - ')}`;
      })
      .join('\n\n');

    const message = `The docs plugin found docs sharing the same id:
\n${idMessages}\n
Docs should have distinct ids.
In case of conflict, you can rename the docs file, or use the ${logger.code(
      'id',
    )} front matter to assign an explicit distinct id to each doc.
    `;

    throw new Error(message);
  }
}

async function loadVersionDocsBase({
  tagsFile,
  context,
  options,
  versionMetadata,
  env,
}: LoadVersionParams & {
  tagsFile: TagsFile | null;
}): Promise<DocMetadataBase[]> {
  const docFiles = await readVersionDocs(versionMetadata, options);
  if (docFiles.length === 0) {
    throw new Error(
      `Docs version "${
        versionMetadata.versionName
      }" has no docs! At least one doc should exist at "${path.relative(
        context.siteDir,
        versionMetadata.contentPath,
      )}".`,
    );
  }
  function processVersionDoc(docFile: DocFile) {
    return processDocMetadata({
      docFile,
      versionMetadata,
      context,
      options,
      env,
      tagsFile,
    });
  }
  const docs = await Promise.all(docFiles.map(processVersionDoc));
  ensureNoDuplicateDocId(docs);
  return docs;
}

async function doLoadVersion({
  context,
  options,
  versionMetadata,
  env,
}: LoadVersionParams): Promise<LoadedVersion> {
  const tagsFile = await getTagsFile({
    contentPaths: versionMetadata,
    tags: options.tags,
  });

  const docsBase: DocMetadataBase[] = await loadVersionDocsBase({
    tagsFile,
    context,
    options,
    versionMetadata,
    env,
  });

  const registry = await buildDocumentRegistry({
    context,
    options,
    versionMetadata,
    docs: docsBase,
  });

  const registeredDocs = applyRegistryToDocs({
    docs: docsBase,
    registry,
    baseUrl: context.baseUrl,
  });

  // TODO we only ever need draftIds in further code, not full draft items
  // To simplify and prevent mistakes, avoid exposing draft
  // replace draft=>draftIds in content loaded
  const [drafts, docs] = _.partition(registeredDocs, (doc) => doc.draft);

  const sidebarProcessorParams: SidebarProcessorParams = {
    sidebarItemsGenerator: options.sidebarItemsGenerator,
    numberPrefixParser: options.numberPrefixParser,
    docs,
    drafts,
    version: versionMetadata,
    sidebarOptions: {
      sidebarCollapsed: options.sidebarCollapsed,
      sidebarCollapsible: options.sidebarCollapsible,
    },
    categoryLabelSlugger: createSlugger(),
  };

  const sidebars = await loadVersionSidebars({
    context,
    options,
    versionMetadata,
    registry,
    docs,
    drafts,
    sidebarProcessorParams,
  });

  const sidebarsUtils = createSidebarsUtils(sidebars);

  const docsById = createDocsByIdIndex(docs);
  const allDocIds = Object.keys(docsById);

  sidebarsUtils.checkSidebarsDocIds({
    allDocIds,
    sidebarFilePath: versionMetadata.sidebarFilePath as string,
  });

  return {
    ...versionMetadata,
    docs,
    drafts,
    sidebars,
    registry,
  };
}

async function loadVersionSidebars({
  context,
  options,
  versionMetadata,
  registry,
  docs,
  drafts,
  sidebarProcessorParams,
}: {
  context: LoadContext;
  options: PluginOptions;
  versionMetadata: VersionMetadata;
  registry: DocumentRegistry;
  docs: DocMetadataBase[];
  drafts: DocMetadataBase[];
  sidebarProcessorParams: SidebarProcessorParams;
}): Promise<Sidebars> {
  if (versionMetadata.sidebarFilePath === false) {
    return loadSidebars(false, sidebarProcessorParams);
  }

  if (typeof versionMetadata.sidebarFilePath === 'string') {
    return loadSidebars(
      versionMetadata.sidebarFilePath,
      sidebarProcessorParams,
    );
  }

  return loadGeneratedDirectorySidebars({
    context,
    options,
    versionMetadata,
    registry,
    docs,
    drafts,
    sidebarProcessorParams,
  });
}

function getDirectorySidebarId({
  registry,
  directory,
}: {
  registry: DocumentRegistry;
  directory: DocumentRegistry['directories'][number];
}): string {
  const root = registry.roots.find((entry) => entry.id === directory.rootId)!;
  if (directory.directory === root.directory) {
    return registry.mode === 'multi-root' ? root.id : 'defaultSidebar';
  }
  return directory.directory;
}

async function loadGeneratedDirectorySidebars({
  context,
  options,
  versionMetadata,
  registry,
  docs,
  drafts,
  sidebarProcessorParams,
}: {
  context: LoadContext;
  options: PluginOptions;
  versionMetadata: VersionMetadata;
  registry: DocumentRegistry;
  docs: DocMetadataBase[];
  drafts: DocMetadataBase[];
  sidebarProcessorParams: SidebarProcessorParams;
}): Promise<Sidebars> {
  const sidebarDirectories: {[sidebarId: string]: string} = {};
  const sidebars: Sidebars = {};
  const rootsById = new Map(registry.roots.map((root) => [root.id, root]));

  for (const directory of registry.directories) {
    const root = rootsById.get(directory.rootId)!;
    const sidebarId = getDirectorySidebarId({registry, directory});
    const rootPath = getRootRoutePath({
      baseUrl: context.baseUrl,
      rootBaseUrl: root.baseUrl,
      versionPath: versionMetadata.path,
      routeBasePath: options.routeBasePath,
    });
    const directorySidebars = await loadSidebars(undefined, {
      ...sidebarProcessorParams,
      docs: docs.filter((doc) =>
        registry.documents.some(
          (document) => document.id === doc.id && document.rootId === root.id,
        ),
      ),
      drafts: drafts.filter((doc) =>
        registry.documents.some(
          (document) => document.id === doc.id && document.rootId === root.id,
        ),
      ),
      version: {
        ...versionMetadata,
        path: registry.mode === 'multi-root' ? rootPath : versionMetadata.path,
      },
      sidebarsConfig: {
        [sidebarId]: [
          {
            type: 'autogenerated',
            dirName: directory.directory,
          },
        ],
      },
    });
    sidebarDirectories[sidebarId] = directory.directory;
    Object.assign(sidebars, directorySidebars);
  }

  return applyGeneratedDirectoryPermalinks({
    sidebars: filterSidebarsByAutoInclude({
      sidebars,
      registry,
      sidebarDirectories,
    }),
    registry,
    sidebarDirectories,
  });
}

function applyGeneratedDirectoryPermalinks({
  sidebars,
  registry,
  sidebarDirectories,
}: {
  sidebars: Sidebars;
  registry: DocumentRegistry;
  sidebarDirectories: {[sidebarId: string]: string};
}): Sidebars {
  return _.mapValues(sidebars, (sidebar, sidebarId) =>
    rewriteSidebarDirectoryPermalinks({
      items: sidebar,
      registry,
      sidebarDirectory: sidebarDirectories[sidebarId] ?? '.',
    }),
  );
}

function rewriteSidebarDirectoryPermalinks({
  items,
  registry,
  sidebarDirectory,
}: {
  items: Sidebars[string];
  registry: DocumentRegistry;
  sidebarDirectory: string;
}): Sidebars[string] {
  return items.map((item) =>
    rewriteSidebarItemDirectoryPermalink({
      item,
      registry,
      sidebarDirectory,
    }),
  );
}

function rewriteSidebarItemDirectoryPermalink({
  item,
  registry,
  sidebarDirectory,
}: {
  item: SidebarItem;
  registry: DocumentRegistry;
  sidebarDirectory: string;
}): SidebarItem {
  if (item.type !== 'category' || item.link?.type !== 'generated-index') {
    if (item.type === 'category') {
      return {
        ...item,
        items: rewriteSidebarDirectoryPermalinks({
          items: item.items,
          registry,
          sidebarDirectory,
        }),
      };
    }
    return item;
  }

  const directory = getGeneratedIndexDirectory({
    sidebarDirectory,
    slug: item.link.slug,
  });
  const registryDirectory = registry.directories.find(
    (entry) => entry.directory === directory,
  );
  const rewritten: SidebarItemCategory = {
    ...item,
    items: rewriteSidebarDirectoryPermalinks({
      items: item.items,
      registry,
      sidebarDirectory,
    }),
    link: registryDirectory
      ? {...item.link, permalink: registryDirectory.htmlUrl}
      : item.link,
  };
  return rewritten;
}

function getGeneratedIndexDirectory({
  sidebarDirectory,
  slug,
}: {
  sidebarDirectory: string;
  slug: string;
}): string {
  if (sidebarDirectory === '.' || sidebarDirectory === '') {
    return slug;
  }
  return `${sidebarDirectory}/${slug}`;
}

export async function loadVersion(
  params: LoadVersionParams,
): Promise<LoadedVersion> {
  try {
    return await doLoadVersion(params);
  } catch (err) {
    // TODO use error cause (but need to refactor many tests)
    logger.error`Loading of version failed for version name=${params.versionMetadata.versionName}`;
    throw err;
  }
}
