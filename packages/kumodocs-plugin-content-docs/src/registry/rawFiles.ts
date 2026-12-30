/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import path from 'node:path';
import {fs} from '@kumodocs/fs';
import {
  aliasedSitePathToRelativePath,
  normalizeUrl,
  posixPath,
} from '@kumodocs/utils';
import {getRawOutputPath, getRootRoutePath} from './urls';
import type {PluginOptions} from '@kumodocs/plugin-content-docs';
import type {LoadContext} from '@kumodocs/types';
import type {
  DocumentRegistry,
  RegistryDocument,
  RegistryRawFile,
  RegistryRoot,
} from './types';
import type {DiscoveredWorkspace} from './discover';

export async function collectRegistryRawFiles({
  context,
  options,
  versionPath,
  workspace,
  roots,
}: {
  context: LoadContext;
  options: PluginOptions;
  versionPath: string;
  workspace: DiscoveredWorkspace;
  roots: RegistryRoot[];
}): Promise<RegistryRawFile[]> {
  const rawFiles = (
    await Promise.all(
      Object.entries(workspace.metadata).flatMap(([directory, metadata]) => {
        const files = metadata.raw?.files;
        if (!files) {
          return [];
        }
        const root = findDirectoryRoot({
          roots,
          directory,
          mode: workspace.mode,
        });
        if (!root) {
          throw new Error(
            `Raw files declared in "${directory}/meta.json" are outside a documentation root.`,
          );
        }
        return Object.entries(files).map(([publicPath, sourcePath]) =>
          createRegistryRawFile({
            context,
            options,
            versionPath,
            workspacePath: workspace.workspacePath,
            root,
            directory,
            publicPath,
            sourcePath,
          }),
        );
      }),
    )
  ).sort((a, b) => a.publicUrl.localeCompare(b.publicUrl));

  return rawFiles;
}

export function assertNoRawUrlCollisions({
  documents,
  rawFiles,
}: {
  documents: RegistryDocument[];
  rawFiles: RegistryRawFile[];
}): void {
  const ownersByUrl = new Map<string, string[]>();

  for (const document of documents) {
    addOwner(ownersByUrl, document.rawUrl, document.relativeSource);
  }
  for (const rawFile of rawFiles) {
    addOwner(ownersByUrl, rawFile.publicUrl, rawFile.relativeSource);
  }

  const collisions = [...ownersByUrl.entries()].filter(
    ([, owners]) => owners.length > 1,
  );
  if (collisions.length === 0) {
    return;
  }

  const details = collisions
    .map(([url, owners]) => `${url}: ${owners.join(', ')}`)
    .join('\n');
  throw new Error(`Documentation Raw URLs collide:\n${details}`);
}

async function createRegistryRawFile({
  context,
  options,
  versionPath,
  workspacePath,
  root,
  directory,
  publicPath,
  sourcePath,
}: {
  context: LoadContext;
  options: PluginOptions;
  versionPath: string;
  workspacePath: string;
  root: RegistryRoot;
  directory: string;
  publicPath: string;
  sourcePath: string;
}): Promise<RegistryRawFile> {
  assertRelativeRawPath(publicPath, 'public path');
  assertRelativeRawPath(sourcePath, 'source path');
  assertNotMarkdownRawFile(sourcePath);

  const declaringDirectoryPath =
    directory === '.' ? workspacePath : path.join(workspacePath, directory);
  const resolvedSourcePath = path.resolve(declaringDirectoryPath, sourcePath);
  assertPathInsideDirectory({
    directoryPath: declaringDirectoryPath,
    targetPath: resolvedSourcePath,
    sourcePath,
  });

  const stats = await fs.stat(resolvedSourcePath).catch(() => undefined);
  if (!stats?.isFile()) {
    throw new Error(
      `Raw file source "${sourcePath}" declared in "${directory}/meta.json" does not exist.`,
    );
  }

  const publicUrl = getRawFilePublicUrl({
    context,
    options,
    versionPath,
    root,
    directory,
    publicPath,
  });

  return {
    rootId: root.id,
    directory,
    publicUrl,
    outputPath: getRawOutputPath({rawUrl: publicUrl, baseUrl: context.baseUrl}),
    sourcePath: resolvedSourcePath,
    relativeSource: posixPath(path.relative(workspacePath, resolvedSourcePath)),
  };
}

function getRawFilePublicUrl({
  context,
  options,
  versionPath,
  root,
  directory,
  publicPath,
}: {
  context: LoadContext;
  options: PluginOptions;
  versionPath: string;
  root: RegistryRoot;
  directory: string;
  publicPath: string;
}): string {
  const rootPath = getRootRoutePath({
    baseUrl: context.baseUrl,
    rootBaseUrl: root.baseUrl,
    versionPath,
    routeBasePath: options.routeBasePath,
  });
  const directorySuffix = getDirectorySuffix(directory, root.directory);
  return normalizeUrl([rootPath, directorySuffix, publicPath]);
}

function getDirectorySuffix(directory: string, rootDirectory: string): string {
  if (directory === rootDirectory || directory === '.') {
    return '';
  }
  if (rootDirectory === '.') {
    return directory;
  }
  return directory.slice(rootDirectory.length + 1);
}

function findDirectoryRoot({
  roots,
  directory,
  mode,
}: {
  roots: RegistryRoot[];
  directory: string;
  mode: DiscoveredWorkspace['mode'];
}): RegistryRoot | undefined {
  if (mode === 'legacy') {
    return roots[0];
  }
  return roots.find(
    (root) =>
      directory === root.directory ||
      directory.startsWith(`${root.directory}/`),
  );
}

function assertRelativeRawPath(rawPath: string, kind: string): void {
  if (
    rawPath.length === 0 ||
    rawPath.startsWith('/') ||
    rawPath.startsWith('\\') ||
    rawPath.includes('\\') ||
    rawPath.split('/').includes('..') ||
    path.isAbsolute(rawPath)
  ) {
    throw new Error(
      `Raw file ${kind} "${rawPath}" must be a relative path without ".." segments.`,
    );
  }
}

function assertNotMarkdownRawFile(sourcePath: string): void {
  const extension = path.posix.extname(sourcePath).toLowerCase();
  if (extension === '.md' || extension === '.mdx') {
    throw new Error(
      `Raw file source "${sourcePath}" cannot be a Markdown document. Markdown and MDX files are mapped automatically through the Document Registry.`,
    );
  }
}

function assertPathInsideDirectory({
  directoryPath,
  targetPath,
  sourcePath,
}: {
  directoryPath: string;
  targetPath: string;
  sourcePath: string;
}): void {
  const relativePath = path.relative(directoryPath, targetPath);
  if (relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
    throw new Error(
      `Raw file source "${sourcePath}" resolves outside its declaring directory.`,
    );
  }
}

function addOwner(
  ownersByUrl: Map<string, string[]>,
  url: string,
  owner: string,
): void {
  const owners = ownersByUrl.get(url) ?? [];
  owners.push(owner);
  ownersByUrl.set(url, owners);
}

export function getPublishableRawEntries({
  registry,
  includeDrafts,
  siteDir,
}: {
  registry: DocumentRegistry;
  includeDrafts: boolean;
  siteDir: string;
}): {publicUrl: string; outputPath: string; sourcePath: string}[] {
  const documents = registry.documents
    .filter((document) => includeDrafts || !document.draft)
    .map((document) => ({
      publicUrl: document.rawUrl,
      outputPath: document.rawOutputPath,
      sourcePath: path.join(
        siteDir,
        aliasedSitePathToRelativePath(document.source),
      ),
    }));
  const rawFiles = registry.rawFiles.map((rawFile) => ({
    publicUrl: rawFile.publicUrl,
    outputPath: rawFile.outputPath,
    sourcePath: rawFile.sourcePath,
  }));
  return [...documents, ...rawFiles];
}
