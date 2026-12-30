/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import path from 'node:path';
import {posixPath} from '@kumodocs/utils';
import {discoverWorkspace} from './discover';
import {resolveAutoInclude, resolveRootNavbarInclude} from './inclusion';
import {
  getDirectoryHtmlUrl,
  getRegistryHtmlUrl,
  getRegistryOutputPaths,
  getRegistryRawUrl,
  getWorkspaceRelativeSource,
  isRegistryDirectoryIndex,
} from './urls';
import {
  assertNoDocumentUrlCollisions,
  assertNoRootUrlCollisions,
} from './collisions';
import {assertNoRawUrlCollisions, collectRegistryRawFiles} from './rawFiles';
import type {
  DocMetadataBase,
  PluginOptions,
  VersionMetadata,
} from '@kumodocs/plugin-content-docs';
import type {LoadContext} from '@kumodocs/types';
import type {DirectoryMetadataMap} from '../sidebars/types';
import type {
  DocumentRegistry,
  RegistryDirectory,
  RegistryDocument,
  RegistryRoot,
} from './types';
import type {DiscoveredWorkspace} from './discover';

export async function buildDocumentRegistry({
  context,
  options,
  versionMetadata,
  docs,
}: {
  context: LoadContext;
  options: PluginOptions;
  versionMetadata: VersionMetadata;
  docs: DocMetadataBase[];
}): Promise<DocumentRegistry> {
  const workspace = await discoverWorkspace(versionMetadata.contentPath);
  const roots = createRegistryRoots({
    workspace,
    versionMetadata,
  });
  assertNoRootUrlCollisions(roots);

  const directories = createRegistryDirectories({
    workspace,
    roots,
    docs,
  });
  const documents = createRegistryDocuments({
    context,
    options,
    versionMetadata,
    workspace,
    roots,
    directories,
    docs,
  });
  assertNoDocumentUrlCollisions(documents);

  const rawFiles = await collectRegistryRawFiles({
    context,
    options,
    versionPath: versionMetadata.path,
    workspace,
    roots,
  });
  assertNoRawUrlCollisions({documents, rawFiles});

  const rootsWithIndex = attachRootIndexUrls({
    context,
    options,
    versionMetadata,
    workspaceMode: workspace.mode,
    roots,
    documents,
  });
  const directoriesWithIndex = attachDirectoryIndexUrls({
    context,
    options,
    versionMetadata,
    workspaceMode: workspace.mode,
    roots: rootsWithIndex,
    directories,
    documents,
  });

  return {
    mode: workspace.mode,
    workspacePath: workspace.workspacePath,
    roots: rootsWithIndex,
    directories: directoriesWithIndex,
    documents,
    rawFiles,
  };
}

function createRegistryRoots({
  workspace,
  versionMetadata,
}: {
  workspace: DiscoveredWorkspace;
  versionMetadata: VersionMetadata;
}): RegistryRoot[] {
  return workspace.roots.map((root) => {
    const metadata = workspace.metadata[root.directory] ?? {};
    const autoInclude = resolveRootNavbarInclude(metadata.autoInclude);
    const name =
      workspace.mode === 'legacy'
        ? (metadata.name ?? metadata.title ?? root.directory)
        : metadata.name!;
    const baseUrl =
      workspace.mode === 'legacy' ? versionMetadata.path : metadata.baseUrl!;

    return {
      id: root.id,
      directory: root.directory,
      contentPath: root.contentPath,
      name,
      baseUrl,
      label: metadata.label ?? name,
      order: metadata.order,
      autoInclude,
      navbarIncluded: autoInclude,
      metadata,
      htmlUrl: '',
      indexDocId: undefined,
      indexHtmlUrl: undefined,
    };
  });
}

function createRegistryDirectories({
  workspace,
  roots,
  docs,
}: {
  workspace: DiscoveredWorkspace;
  roots: RegistryRoot[];
  docs: DocMetadataBase[];
}): RegistryDirectory[] {
  return roots.flatMap((root) => {
    const directoryPaths = collectRootDirectories({root, docs, workspace});
    const resolvedByDirectory = new Map<string, boolean>();

    return directoryPaths.map((directory) => {
      const parentDirectory = getParentDirectory(directory, root.directory);
      const inheritedValue =
        parentDirectory === undefined
          ? true
          : (resolvedByDirectory.get(parentDirectory) ?? true);
      const metadata = getDirectoryMetadata({
        workspace,
        directory,
      });
      // Root autoInclude controls Navbar inclusion only.
      const directoryAutoInclude =
        directory === root.directory ? undefined : metadata?.autoInclude;
      const autoInclude = resolveAutoInclude(
        directoryAutoInclude,
        inheritedValue,
      );
      resolvedByDirectory.set(directory, autoInclude);

      return {
        rootId: root.id,
        directory,
        autoInclude,
        sidebarIncluded: autoInclude,
        metadata,
        htmlUrl: '',
        indexDocId: undefined,
        indexHtmlUrl: undefined,
      };
    });
  });
}

function createRegistryDocuments({
  context,
  options,
  versionMetadata,
  workspace,
  roots,
  directories,
  docs,
}: {
  context: LoadContext;
  options: PluginOptions;
  versionMetadata: VersionMetadata;
  workspace: DiscoveredWorkspace;
  roots: RegistryRoot[];
  directories: RegistryDirectory[];
  docs: DocMetadataBase[];
}): RegistryDocument[] {
  const directoryByKey = new Map(
    directories.map((directory) => [
      `${directory.rootId}:${directory.directory}`,
      directory,
    ]),
  );

  return docs
    .map((doc) => {
      const relativeSource = getWorkspaceRelativeSource(doc);
      const root = findDocumentRoot({
        roots,
        relativeSource,
        mode: workspace.mode,
      });
      if (!root) {
        return undefined;
      }

      const directory = getDocumentDirectory(relativeSource, root.directory);
      const directoryRecord = directoryByKey.get(`${root.id}:${directory}`);
      const inheritedValue = directoryRecord?.autoInclude ?? true;
      const autoInclude = resolveAutoInclude(
        doc.frontMatter.autoInclude,
        inheritedValue,
      );
      const isDirectoryIndex = isRegistryDirectoryIndex(doc);
      const htmlUrl = getRegistryHtmlUrl({
        mode: workspace.mode,
        versionPath: versionMetadata.path,
        baseUrl: context.baseUrl,
        routeBasePath: options.routeBasePath,
        rootBaseUrl: root.baseUrl,
        doc,
        rootDirectory: root.directory,
        options,
      });
      const rawUrl = getRegistryRawUrl({
        htmlUrl,
        relativeSource,
        isDirectoryIndex,
      });
      const outputPaths = getRegistryOutputPaths({
        htmlUrl,
        rawUrl,
        baseUrl: context.baseUrl,
      });

      return {
        id: doc.id,
        rootId: root.id,
        source: doc.source,
        relativeSource,
        format: relativeSource.endsWith('.mdx') ? 'mdx' : 'md',
        directory,
        isDirectoryIndex,
        htmlUrl,
        rawUrl,
        htmlOutputPath: outputPaths.htmlOutputPath,
        rawOutputPath: outputPaths.rawOutputPath,
        autoInclude,
        sidebarIncluded: autoInclude,
        draft: doc.draft,
        metadata: directoryRecord?.metadata,
      } satisfies RegistryDocument;
    })
    .filter((document): document is RegistryDocument => document !== undefined)
    .sort((a, b) => a.relativeSource.localeCompare(b.relativeSource));
}

function attachRootIndexUrls({
  context,
  options,
  versionMetadata,
  workspaceMode,
  roots,
  documents,
}: {
  context: LoadContext;
  options: PluginOptions;
  versionMetadata: VersionMetadata;
  workspaceMode: DiscoveredWorkspace['mode'];
  roots: RegistryRoot[];
  documents: RegistryDocument[];
}): RegistryRoot[] {
  return roots.map((root) => {
    const htmlUrl = getDirectoryHtmlUrl({
      mode: workspaceMode,
      versionPath: versionMetadata.path,
      baseUrl: context.baseUrl,
      routeBasePath: options.routeBasePath,
      rootBaseUrl: root.baseUrl,
      rootDirectory: root.directory,
      directory: root.directory,
      options,
    });
    const indexDocument = findDirectoryIndexDocument({
      documents,
      rootId: root.id,
      directory: root.directory,
    });
    return {
      ...root,
      htmlUrl: indexDocument?.htmlUrl ?? htmlUrl,
      indexDocId: indexDocument?.id,
      indexHtmlUrl: indexDocument?.htmlUrl,
    };
  });
}

function attachDirectoryIndexUrls({
  context,
  options,
  versionMetadata,
  workspaceMode,
  roots,
  directories,
  documents,
}: {
  context: LoadContext;
  options: PluginOptions;
  versionMetadata: VersionMetadata;
  workspaceMode: DiscoveredWorkspace['mode'];
  roots: RegistryRoot[];
  directories: RegistryDirectory[];
  documents: RegistryDocument[];
}): RegistryDirectory[] {
  const rootsById = new Map(roots.map((root) => [root.id, root]));
  return directories.map((directory) => {
    const root = rootsById.get(directory.rootId)!;
    const htmlUrl = getDirectoryHtmlUrl({
      mode: workspaceMode,
      versionPath: versionMetadata.path,
      baseUrl: context.baseUrl,
      routeBasePath: options.routeBasePath,
      rootBaseUrl: root.baseUrl,
      rootDirectory: root.directory,
      directory: directory.directory,
      options,
    });
    const indexDocument = findDirectoryIndexDocument({
      documents,
      rootId: directory.rootId,
      directory: directory.directory,
    });
    return {
      ...directory,
      htmlUrl: indexDocument?.htmlUrl ?? htmlUrl,
      indexDocId: indexDocument?.id,
      indexHtmlUrl: indexDocument?.htmlUrl,
    };
  });
}

function findDirectoryIndexDocument({
  documents,
  rootId,
  directory,
}: {
  documents: RegistryDocument[];
  rootId: string;
  directory: string;
}): RegistryDocument | undefined {
  return documents.find(
    (document) =>
      document.rootId === rootId &&
      document.directory === directory &&
      document.isDirectoryIndex &&
      !document.draft,
  );
}

function collectRootDirectories({
  root,
  docs,
  workspace,
}: {
  root: RegistryRoot;
  docs: DocMetadataBase[];
  workspace: DiscoveredWorkspace;
}): string[] {
  const directories = new Set<string>([root.directory]);

  for (const directory of Object.keys(workspace.metadata)) {
    if (belongsToRoot(directory, root.directory)) {
      directories.add(directory);
    }
  }

  for (const doc of docs) {
    const relativeSource = getWorkspaceRelativeSource(doc);
    if (
      !belongsToRoot(relativeSource, root.directory) &&
      root.directory !== '.'
    ) {
      continue;
    }
    let current = path.posix.dirname(relativeSource);
    while (current && current !== '.') {
      if (belongsToRoot(current, root.directory) || root.directory === '.') {
        directories.add(current);
      }
      current = path.posix.dirname(current);
    }
  }

  return [...directories].sort((a, b) => {
    const depthDiff = a.split('/').length - b.split('/').length;
    return depthDiff !== 0 ? depthDiff : a.localeCompare(b);
  });
}

function getDirectoryMetadata({
  workspace,
  directory,
}: {
  workspace: DiscoveredWorkspace;
  directory: string;
}): DirectoryMetadataMap[string] | undefined {
  if (workspace.mode === 'legacy' && directory === '.') {
    return workspace.metadata['.'];
  }
  return workspace.metadata[directory];
}

function findDocumentRoot({
  roots,
  relativeSource,
  mode,
}: {
  roots: RegistryRoot[];
  relativeSource: string;
  mode: DiscoveredWorkspace['mode'];
}): RegistryRoot | undefined {
  if (mode === 'legacy') {
    return roots[0];
  }
  return roots.find((root) => belongsToRoot(relativeSource, root.directory));
}

function getDocumentDirectory(
  relativeSource: string,
  rootDirectory: string,
): string {
  const directory = path.posix.dirname(relativeSource);
  if (directory === '.') {
    return rootDirectory;
  }
  return posixPath(directory);
}

function getParentDirectory(
  directory: string,
  rootDirectory: string,
): string | undefined {
  if (directory === rootDirectory) {
    return undefined;
  }
  const parent = path.posix.dirname(directory);
  if (parent === '.') {
    return rootDirectory === '.' ? undefined : rootDirectory;
  }
  return parent;
}

function belongsToRoot(targetPath: string, rootDirectory: string): boolean {
  return (
    targetPath === rootDirectory || targetPath.startsWith(`${rootDirectory}/`)
  );
}
