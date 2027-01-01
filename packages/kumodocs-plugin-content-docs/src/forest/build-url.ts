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

import {normalizeUrl} from '@kumodocs/utils';

import {getEntityBaseUrl} from './entity-context';
import type {RouterEntity} from './model';
import type {ParseContext} from './parse-context';

// Build HTML URLs while preserving the effective baseUrl of each directory.
// rootUrl is inherited from the forest root and is never replaced by baseUrl.
export function buildUrl(entity: RouterEntity, context: ParseContext): void {
  buildHtmlUrl(entity, context.baseUrl, []);
}

function buildHtmlUrl(
  entity: RouterEntity,
  inheritedBaseUrl: string,
  routeSegments: string[],
): void {
  const baseUrl = getEntityBaseUrl(entity, inheritedBaseUrl);

  entity.htmlUrl = normalizeUrl([baseUrl, entity.rootUrl, ...routeSegments]);

  for (const child of entity.children) {
    if (child.isRawResource()) {
      continue;
    }

    buildHtmlUrl(child, baseUrl, [...routeSegments, child.router]);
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
