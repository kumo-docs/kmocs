/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import path from 'node:path';
import logger from '@kumodocs/logger';
import {glob} from '@kumodocs/glob';
import {fs} from '@kumodocs/fs';
import {posixPath} from '@kumodocs/utils';
import {
  assertDirectoryMetadata,
  assertRootMetadata,
  readWorkspaceMetadata,
} from './metadata';
import type {DirectoryMetadataMap} from '../sidebars/types';
import type {WorkspaceMode} from './types';

export type DiscoveredRoot = {
  id: string;
  directory: string;
  contentPath: string;
};

export type DiscoveredWorkspace = {
  mode: WorkspaceMode;
  workspacePath: string;
  metadata: DirectoryMetadataMap;
  roots: DiscoveredRoot[];
};

export async function discoverWorkspace(
  workspacePath: string,
): Promise<DiscoveredWorkspace> {
  const metadata = await readWorkspaceMetadata(workspacePath);
  const childDirectories = await listChildDirectories(workspacePath);
  const rootDirectories = childDirectories.filter((directory) =>
    Boolean(metadata[directory]),
  );

  if (rootDirectories.length === 0) {
    return {
      mode: 'legacy',
      workspacePath,
      metadata,
      roots: [
        {
          id: '.',
          directory: '.',
          contentPath: workspacePath,
        },
      ],
    };
  }

  await assertMultiRootWorkspace({
    workspacePath,
    childDirectories,
    rootDirectories,
  });
  assertRootAndDirectoryMetadata({metadata, rootDirectories});

  return {
    mode: 'multi-root',
    workspacePath,
    metadata,
    roots: rootDirectories.map((directory) => ({
      id: directory,
      directory,
      contentPath: path.join(workspacePath, directory),
    })),
  };
}

async function listChildDirectories(workspacePath: string): Promise<string[]> {
  const entries = await fs.readdir(workspacePath, {withFileTypes: true});
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));
}

async function assertMultiRootWorkspace({
  workspacePath,
  childDirectories,
  rootDirectories,
}: {
  workspacePath: string;
  childDirectories: string[];
  rootDirectories: string[];
}): Promise<void> {
  const workspaceDocs = await glob(['*.md', '*.mdx'], {cwd: workspacePath});
  if (workspaceDocs.length > 0) {
    throw new Error(
      `Multi-root documentation workspace "${workspacePath}" cannot contain Markdown files directly under the workspace: ${workspaceDocs.join(
        ', ',
      )}.`,
    );
  }

  const ignoredDirectories = childDirectories.filter(
    (directory) => !rootDirectories.includes(directory),
  );
  await warnIgnoredDirectories({workspacePath, ignoredDirectories});
}

async function warnIgnoredDirectories({
  workspacePath,
  ignoredDirectories,
}: {
  workspacePath: string;
  ignoredDirectories: string[];
}): Promise<void> {
  for (const directory of ignoredDirectories) {
    const docs = await glob('**/*.{md,mdx}', {
      cwd: path.join(workspacePath, directory),
    });
    if (docs.length === 0) {
      continue;
    }
    logger.warn`Ignoring documentation directory path=${posixPath(
      path.join(workspacePath, directory),
    )} because it has no meta.json. Files: ${docs.join(', ')}`;
  }
}

function assertRootAndDirectoryMetadata({
  metadata,
  rootDirectories,
}: {
  metadata: DirectoryMetadataMap;
  rootDirectories: string[];
}): void {
  for (const directory of rootDirectories) {
    assertRootMetadata(directory, metadata[directory]!);
  }

  for (const [directory, directoryMetadata] of Object.entries(metadata)) {
    if (directory === '.' || rootDirectories.includes(directory)) {
      continue;
    }
    assertDirectoryMetadata({directory, metadata: directoryMetadata});
  }
}
