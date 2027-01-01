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
// file: build-url.ts
//
// Build HTML and Raw URLs for RouterEntity instances.
//
// Processing:
// 1. Generate the root HTML URL from baseUrl and rootUrl.
// 2. Traverse the document RouterEntity tree.
// 3. Generate each document entity's HTML URL from its router hierarchy.
// 4. Traverse each declared Raw resource tree.
// 5. Generate Raw URLs from the Raw router hierarchy.
// 6. Store generated URLs in RouterEntity.
//
// Responsibilities:
// - Generate HTML URLs for document entities.
// - Generate Raw URLs for Raw File entities.
// - Preserve declared routers as public URL identifiers.
// - Keep physical file locations out of URL generation.
//

import {normalizeUrl} from '@kumodocs/utils';

import type {RouterEntity} from './model';
import type {ParseContext} from './parse-context';

// Build HTML URLs for the document RouterEntity tree.
export function buildUrl(entity: RouterEntity, context: ParseContext): void {
  const rootUrl = normalizeUrl([context.baseUrl, entity.rootUrl]);

  entity.htmlUrl = rootUrl;

  for (const child of entity.children) {
    if (child.isRawResource()) {
      continue;
    }

    buildHtmlUrl(child, rootUrl);
  }
}

// Build HTML URLs recursively from the document router hierarchy.
function buildHtmlUrl(entity: RouterEntity, parentUrl: string): void {
  entity.htmlUrl = normalizeUrl([parentUrl, entity.router]);

  for (const child of entity.children) {
    if (child.isRawResource()) {
      continue;
    }

    buildHtmlUrl(child, entity.htmlUrl);
  }
}

// Build Raw URLs for a declared Raw resource tree.
export function buildRawUrl(entity: RouterEntity, parent: RouterEntity): void {
  buildRawUrlTree(entity, parent.htmlUrl);
}

// Build Raw URLs recursively from the Raw router hierarchy.
function buildRawUrlTree(entity: RouterEntity, parentUrl: string): void {
  const currentUrl = normalizeUrl([parentUrl, entity.router]);

  if (entity.isRawResource() && entity.isFile()) {
    entity.rawUrl = currentUrl;
    return;
  }

  for (const child of entity.children) {
    buildRawUrlTree(child, currentUrl);
  }
}
