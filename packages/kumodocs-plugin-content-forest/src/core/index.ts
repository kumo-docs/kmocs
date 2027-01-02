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
// file: index.ts
//
// Build the complete document Forest.
//
// Processing:
// 1. Receive the configuration of all document roots.
// 2. Scan each document root and its declared document pages.
// 3. Scan Raw resources declared by each document directory.
// 4. Generate HTML URLs for document entities.
// 5. Generate Raw URLs for Raw resource trees.
// 6. Build source path, HTML URL and Raw URL indexes.
// 7. Return the completed ForestRoot.
//
// Responsibilities:
// - Coordinate Forest scanning and construction.
// - Preserve the existing document file entity resolver.
// - Coordinate HTML and Raw URL generation.
// - Build lookup indexes for the complete Forest.
//

import path from 'node:path';

import {buildIndex} from './build-index';
import {buildRawUrl, buildUrl} from './build-url';
import {ParseContext} from './parse-context';
import {scanDir} from './scan-dir';
import {parseWorkspace} from './parse-workspace';

import {SpaceRoot} from './model';
import type {RouterEntity} from './model';

export {buildIndex} from './build-index';
export {buildRawUrl, buildUrl} from './build-url';
export {buildEntity} from './build-entity';
export {parseMeta} from './parse-meta';
export {scanDir} from './scan-dir';
export {parseWorkspace} from './parse-workspace';
export type {
  WorkspaceConfig,
  WorkspaceRootConfig,
  ResolvedWorkspaceRoot,
} from './parse-workspace';
export {scanRawDir} from './scan-raw-dir';

export {SpaceRoot, RouterEntity, routerTypes} from './model';
export {
  ForestRoot,
  VersionsRoot,
  VersionRoot,
  I18nRoot,
  LocaleRoot,
} from './workspace-model';

export type {RawMeta, RouterMeta, RouterTypes} from './model';

export {ForestSettings} from './forest-settings';
export {ParseContext} from './parse-context';

///////////////////////////////////////////////////////////////////////
// Forest configuration

///////////////////////////////////////////////////////////////////////
// Forest configuration

export interface BuildForestOptions {
  workDir: string;
  resolveFileEntity: (
    pagePath: string,
    context: ParseContext,
  ) => Promise<RouterEntity | undefined>;
}

///////////////////////////////////////////////////////////////////////
// Forest construction

// Build the complete Forest from the explicitly configured Workspace.
export async function buildForest(
  options: BuildForestOptions,
): Promise<SpaceRoot> {
  const workDir = path.resolve(options.workDir);
  const workspace = await parseWorkspace(workDir);
  const forest = new SpaceRoot({
    workingDir: workDir,
  });

  for (const [rootOrder, config] of workspace.roots.entries()) {
    const root = await scanDir(
      workDir,
      config.dirPath,
      config.baseUrl,
      options.resolveFileEntity,
    );

    root.workspaceName = config.name;
    root.order = rootOrder;
    forest.roots.push(root);

    const context = new ParseContext({
      workingDir: workDir,
      dirPath: config.dirPath,
      spaceUrl: config.baseUrl,
    });

    buildUrl(root, context);
    buildRawUrls(root);
  }

  buildIndex(forest);

  return forest;
}

// Generate Raw URLs for Raw resources declared by document entities.
function buildRawUrls(entity: RouterEntity): void {
  for (const child of entity.children) {
    if (child.isRawResource()) {
      buildRawUrl(child, entity);
      continue;
    }

    buildRawUrls(child);
  }
}

///////////////////////////////////////////////////////////////////////
// Forest navigation

///////////////////////////////////////////////////////////////////////
// Forest navigation

// Find the parent entity of the specified Forest entity.
export function getParentEntity(
  forest: SpaceRoot,
  target: RouterEntity,
): RouterEntity | undefined {
  function findParent(entity: RouterEntity): RouterEntity | undefined {
    for (const child of entity.children) {
      if (child === target) {
        return entity;
      }

      const parent = findParent(child);

      if (parent) {
        return parent;
      }
    }

    return undefined;
  }

  for (const root of forest.roots) {
    const parent = findParent(root);

    if (parent) {
      return parent;
    }
  }

  return undefined;
}

// Get the Sidebar entries for the current document or directory.
//
// Processing:
// 1. Locate the current entity in the Forest.
// 2. Resolve the directory that owns the current Sidebar.
// 3. Collect the directory's direct child entities.
// 4. Exclude entities hidden from the Sidebar.
// 5. Preserve the original entity order.
//
// Responsibilities:
// - Provide Sidebar entries for the current location.
// - Apply Sidebar visibility rules.
// - Preserve the Forest entity hierarchy and ordering.

// Get the Sidebar entries for the current document or directory.
//
// Processing:
// 1. Resolve the directory that owns the current Sidebar.
// 2. Collect the directory's direct child entities.
// 3. Exclude entities hidden from the Sidebar.
// 4. Exclude Raw resources.
// 5. Preserve the original entity order.
//
// Responsibilities:
// - Provide Sidebar entries for the current location.
// - Apply Sidebar visibility rules.
// - Preserve the Forest entity hierarchy and ordering.
// Find a document entity by its source path relative to workingDir.
export function getEntityByFileName(
  forest: SpaceRoot,
  fileName: string,
): RouterEntity | undefined {
  return forest.forest.get(fileName);
}

// Find a document entity by its generated HTML URL.
export function getEntityByUrl(
  forest: SpaceRoot,
  url: string,
): RouterEntity | undefined {
  return forest.forestUrl.get(url);
}

// Find a Raw File entity by its generated Raw URL.
export function getRawEntityByUrl(
  forest: SpaceRoot,
  url: string,
): RouterEntity | undefined {
  return forest.forestRawUrl.get(url);
}

// Return Workspace Roots eligible for Navbar inclusion.
export function getNavbarRoots(forest: ForestRoot): RouterEntity[] {
  return forest.roots
    .filter((root) => !root.hidden && root.navbarIncluded !== false)
    .sort((a, b) => {
      const orderA = a.order ?? 0;
      const orderB = b.order ?? 0;

      return orderA - orderB;
    });
}

export function getSidebar(
  forest: SpaceRoot,
  current: RouterEntity,
): RouterEntity[] {
  const owner = current.isFile() ? getParentEntity(forest, current) : current;

  if (!owner) {
    return [];
  }

  return owner.children.filter(
    (entity) => !entity.hidden && !entity.isRawResource(),
  );
}

// Get the sibling entities of the specified Forest entity.
//
// Processing:
// 1. Locate the parent of the specified entity.
// 2. Collect the parent's direct child entities.
// 3. Exclude the specified entity itself.
// 4. Preserve the original entity order.
//
// Responsibilities:
// - Provide direct sibling entities for a Forest entity.
// - Preserve the Forest entity hierarchy and ordering.
// - Keep structural queries independent of Sidebar visibility rules.
export function getSiblings(
  forest: SpaceRoot,
  entity: RouterEntity,
): RouterEntity[] {
  const parent = getParentEntity(forest, entity);

  if (!parent) {
    return [];
  }

  return parent.children.filter((sibling) => sibling !== entity);
}
