// Copyright (C) 2026 Kumo inc. and its affiliates. All Rights Reserved.
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.
//
// file: scan-dir.ts
//
// Scan the document directory and build the RouterEntity tree using
// breadth-first traversal.
//
// Processing:
// 1. Receive the document root directory and its initial settings.
// 2. Create the root ParseContext and scan the root directory.
// 3. Parse the Meta and build the RouterEntity for each directory.
// 4. Process declared pages in their original order.
// 5. Create and configure a ParseContext for each child directory.
// 6. Append child entities to their parent entity.
// 7. Enqueue child directories for subsequent breadth-first processing.
// 8. Return the completed root RouterEntity tree.
//
// Responsibilities:
// - Construct and configure ParseContext instances.
// - Coordinate breadth-first document directory scanning.
// - Preserve the declaration order of pages.
// - Build the parent-child relationships between RouterEntity instances.
//

import path from 'node:path';
import {fs} from '@kumodocs/fs';
import {ParseContext} from './parse-context';
import {parseMeta} from './parse-meta';
import {buildEntity} from './build-entity';
import {scanRawDir} from './scan-raw-dir';
import type {RouterEntity, RouterMeta} from './model';

// Generic directory index matching belongs to Forest.
// Docs-specific Category Index metadata remains in the Docs package.
function isForestCategoryIndex({
  fileName,
  directories,
}: {
  fileName: string;
  directories: string[];
}): boolean {
  const eligibleDocIndexNames = [
    'index',
    'readme',
    directories[0]?.toLowerCase(),
  ];

  return eligibleDocIndexNames.includes(fileName.toLowerCase());
}

interface ScanTask {
  context: ParseContext;
  meta: RouterMeta;
  entity: RouterEntity;
}

export async function scanDir(
  workingDir: string,
  dirPath: string,
  spaceUrl: string,
  resolveFileEntity: (
    pagePath: string,
    context: ParseContext,
  ) => Promise<RouterEntity | undefined>,
): Promise<RouterEntity> {
  const rootContext = new ParseContext();

  rootContext.workingDir = workingDir;
  rootContext.dirPath = path.resolve(dirPath);
  rootContext.rootDir = rootContext.dirPath;
  rootContext.spaceUrl = spaceUrl;
  rootContext.order = -1;

  const rootMeta = await parseMeta(rootContext);
  const rootEntity = buildEntity(rootMeta, rootContext);

  const queue: ScanTask[] = [
    {
      context: rootContext,
      meta: rootMeta,
      entity: rootEntity,
    },
  ];

  let head = 0;

  while (head < queue.length) {
    const task = queue[head++];

    if (!task) {
      continue;
    }

    const {context, meta, entity} = task;

    for (const [order, page] of (meta.pages ?? []).entries()) {
      const pagePath = path.resolve(context.dirPath, page);

      await assertPagePathWithinRoot(context.rootDir, pagePath);

      const fileEntity = await resolveFileEntity(pagePath, context);

      if (fileEntity) {
        fileEntity.order = order;

        const sourcePath = fileEntity.fileName.replace(/\\/g, '/');
        const source = path.posix.parse(sourcePath);

        const relativeDirectory = path.relative(
          context.rootDir,
          context.dirPath,
        );

        const directories =
          relativeDirectory === ''
            ? ['.']
            : relativeDirectory.split(path.sep).reverse();

        const isMarkdown = source.ext === '.md' || source.ext === '.mdx';

        if (
          isMarkdown &&
          isForestCategoryIndex({
            fileName: source.name,
            directories,
          })
        ) {
          if (entity.indexEntity) {
            throw new Error(
              `Directory "${context.dirPath}" declares more than one index document.`,
            );
          }

          entity.hasIndex = true;
          entity.indexEntity = fileEntity;
        }

        entity.children.push(fileEntity);
        continue;
      }

      const childContext = new ParseContext();

      childContext.workingDir = context.workingDir;
      childContext.dirPath = pagePath;
      childContext.rootDir = context.rootDir;
      childContext.spaceUrl = context.spaceUrl;
      childContext.parent = entity;
      childContext.order = order;

      const childMeta = await parseMeta(childContext);
      const childEntity = buildEntity(childMeta, childContext);

      entity.children.push(childEntity);

      queue.push({
        context: childContext,
        meta: childMeta,
        entity: childEntity,
      });
    }

    // Raw resources belong to the current document directory.
    // They are scanned independently from the declared document pages.
    const rawEntities = await scanRawDir(context, meta);
    entity.children.push(...rawEntities);
  }

  return rootEntity;
}

// Ensure a declared page remains inside its Workspace Root.
// Check both the lexical path and the resolved filesystem path so
// that parent traversal and symlink traversal cannot escape the Root.
async function assertPagePathWithinRoot(
  rootDir: string,
  pagePath: string,
): Promise<void> {
  const root = path.resolve(rootDir);
  const target = path.resolve(pagePath);

  const relative = path.relative(root, target);

  if (
    relative === '..' ||
    relative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relative)
  ) {
    throw new Error(
      `Page path "${pagePath}" escapes Workspace Root "${root}".`,
    );
  }

  let realRoot: string;
  let realTarget: string;

  try {
    [realRoot, realTarget] = await Promise.all([
      fs.realpath(root),
      fs.realpath(target),
    ]);
  } catch (error) {
    throw new Error(
      `Cannot resolve page path "${pagePath}": ${
        error instanceof Error ? error.message : String(error)
      }`,
      {cause: error},
    );
  }

  const realRelative = path.relative(realRoot, realTarget);

  if (
    realRelative === '..' ||
    realRelative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(realRelative)
  ) {
    throw new Error(
      `Page path "${pagePath}" resolves outside Workspace Root "${root}".`,
    );
  }
}
