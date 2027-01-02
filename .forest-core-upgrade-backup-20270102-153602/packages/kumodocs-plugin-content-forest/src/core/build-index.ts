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
// file: build-index.ts
//
// Build lookup indexes for Forest entities.
//
// Processing:
// 1. Traverse all document roots and their descendants.
// 2. Index document entities by their source file paths.
// 3. Index entities by their generated HTML URLs.
// 4. Index Raw File entities by their generated Raw URLs.
// 5. Replace the ForestRoot indexes after all entries are validated.
//
// Duplicate keys are rejected to prevent entities from being silently
// overwritten.

import type {ForestRoot, RouterEntity} from './model';

export function buildIndex(forest: ForestRoot): void {
  const sourceIndex = new Map<string, RouterEntity>();
  const htmlIndex = new Map<string, RouterEntity>();
  const rawIndex = new Map<string, RouterEntity>();

  for (const root of forest.roots) {
    indexEntity(root, undefined, sourceIndex, htmlIndex, rawIndex);
  }

  forest.forest.clear();
  forest.forestUrl.clear();
  forest.forestRawUrl.clear();

  for (const [fileName, entity] of sourceIndex) {
    forest.forest.set(fileName, entity);
  }

  for (const [url, entity] of htmlIndex) {
    forest.forestUrl.set(url, entity);
  }

  for (const [url, entity] of rawIndex) {
    forest.forestRawUrl.set(url, entity);
  }
}

function indexEntity(
  entity: RouterEntity,
  parent: RouterEntity | undefined,
  sourceIndex: Map<string, RouterEntity>,
  htmlIndex: Map<string, RouterEntity>,
  rawIndex: Map<string, RouterEntity>,
): void {
  if (entity.isRawResource() && entity.isFile()) {
    if (!entity.hasRawUrl()) {
      throw new Error(`Raw URL is missing for entity "${entity.router}".`);
    }

    addIndex(rawIndex, entity.rawUrl, entity, 'Raw URL');
  } else {
    if (entity.isFile()) {
      if (entity.hasRawUrl()) {
        addIndex(rawIndex, entity.rawUrl, entity, 'Raw URL');
      }

      if (entity.fileName) {
        addIndex(sourceIndex, entity.fileName, entity, 'source path');
      }
    }

    // A Category Index document shares its directory's HTML route.
    // Keep the directory as the HTML lookup result.
    const isCategoryIndex = parent?.indexEntity === entity;

    if (entity.hasHtmlUrl() && !isCategoryIndex) {
      addIndex(htmlIndex, entity.htmlUrl, entity, 'HTML URL');
    }
  }

  for (const child of entity.children) {
    indexEntity(child, entity, sourceIndex, htmlIndex, rawIndex);
  }
}

function addIndex(
  index: Map<string, RouterEntity>,
  key: string,
  entity: RouterEntity,
  indexName: string,
): void {
  const existing = index.get(key);

  if (existing) {
    throw new Error(
      `Duplicate ${indexName} "${key}" between ` +
        `"${describeEntity(existing)}" and "${describeEntity(entity)}".`,
    );
  }

  index.set(key, entity);
}

function describeEntity(entity: RouterEntity): string {
  return entity.fileName || entity.router || '<unnamed>';
}
