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

import path from 'node:path';
import {normalizeUrl} from '@kumodocs/utils';

import type {RouterEntity} from './model';
import type {ParseContext} from './parse-context';

// baseUrl belongs to the Workspace Root.
// rootUrl belongs to the document tree and is inherited by descendants.
export function buildUrl(entity: RouterEntity, context: ParseContext): void {
  if (!context.baseUrl) {
    throw new Error('Workspace Root baseUrl is required.');
  }

  const rootUrl = entity.rootUrl;

  if (!rootUrl) {
    throw new Error('Document tree rootUrl is required.');
  }

  buildHtmlUrls(entity, context.baseUrl, rootUrl, []);
}

function buildHtmlUrls(
  entity: RouterEntity,
  baseUrl: string,
  rootUrl: string,
  routeSegments: string[],
): void {
  entity.rootUrl = rootUrl;
  entity.htmlUrl = normalizeUrl([baseUrl, rootUrl, ...routeSegments]);

  for (const child of entity.children) {
    if (child.isRawResource()) {
      continue;
    }

    const isDirectoryIndex = entity.indexEntity === child;

    const childSegments = isDirectoryIndex
      ? routeSegments
      : [...routeSegments, child.router];

    child.rootUrl = rootUrl;
    child.htmlUrl = normalizeUrl([baseUrl, rootUrl, ...childSegments]);

    if (child.isFile()) {
      buildDocumentRawUrl(child, isDirectoryIndex);
      continue;
    }

    buildHtmlUrls(child, baseUrl, rootUrl, childSegments);
  }
}

// Generate Raw URLs for every Markdown/MDX page declared in pages.
// Directory Index documents use the Registry index-file convention.
function buildDocumentRawUrl(
  entity: RouterEntity,
  isDirectoryIndex: boolean,
): void {
  const sourcePath = entity.fileName.replace(/\\/g, '/');
  const extension = path.posix.extname(sourcePath).toLowerCase();

  if (extension !== '.md' && extension !== '.mdx') {
    return;
  }

  if (isDirectoryIndex) {
    entity.rawUrl = normalizeUrl([entity.htmlUrl, `index${extension}`]);
    return;
  }

  entity.rawUrl = `${entity.htmlUrl.replace(/\/$/, '')}${extension}`;
}

// Build Raw URLs for a declared Raw resource tree.
export function buildRawUrl(entity: RouterEntity, parent: RouterEntity): void {
  buildRawUrlTree(entity, parent.htmlUrl);
}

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
