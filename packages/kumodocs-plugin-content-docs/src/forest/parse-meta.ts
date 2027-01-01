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

// file: parse-meta.ts

// Parse the meta.json in the current directory.
//
// Processing:
// 1. Read meta.json from the current directory.
// 2. Parse its JSON content.
// 3. Validate the configuration structure and field types.
// 4. Validate semantic constraints between fields.
// 5. Return the validated RouterMeta.
//
// Meta specification:
//
// General rules:
//
// - meta.json must contain a valid JSON object.
// - Field names are case-sensitive.
// - Only declared fields are accepted.
// - Optional fields remain undefined when omitted.
// - Parsing must not infer configuration from the filesystem.
// - Meta describes the current document directory and its children.
// - Child ordering is determined by the declaration order in the
//   parent's pages and raw arrays, not by the child's meta.json.
// - The current entity's order is provided by ParseContext.order.
//
// RouterMeta fields:
//
// router?: string
// - Public route identifier of the current directory.
// - Independent of the physical directory name.
// - The reserved router "index" cannot be defined by users.
// - The index route is generated and managed by the framework.
//
// label?: string
// - Display name of the current directory.
//
// baseUrl?: string
// - Base URL configuration for the current directory.
// - Must not be confused with the document tree root URL (rootUrl).
// - Inherits from the parent context when omitted.
// - A valid baseUrl must exist after inheritance.
//
// pages?: string[]
// - Explicitly declares document pages and child directories.
// - Only entries listed in pages are included in the document tree.
// - Entries are relative to the current directory.
// - Each entry must be a non-empty string.
// - The declaration order determines the order of document children.
// - Each declared entry is resolved and parsed as a document entity.
// - Child directories are recursively parsed through their own meta.json.
//
// hidden?: boolean
// - Controls whether the document is hidden from public navigation.
// - Hidden state follows one-way inheritance from parent to child.
// - If the parent is hidden, the child must also be hidden.
// - A child cannot override a hidden parent with hidden: false.
// - If omitted, the child inherits the parent's hidden state.
// - The root document defaults to visible when hidden is omitted.
//
// defaultOpen?: boolean
// - Default expanded state of the navigation node.
//
// collapsible?: boolean
// - Whether the navigation node can be collapsed.
//
// appendChildrenToIndex?: boolean
// - Whether child document links are appended to the current index page.
//
// description?: string
// - Description of the document.
//
// redirect?: string
// - Redirect destination of the current route.
// - A redirecting route cannot declare pages or raw resources.
//
// raw?: RawMeta[]
// - Explicitly declares Raw resources belonging to this directory.
// - Raw resources are independent of document pages.
// - Raw resources do not require their own meta.json.
// - The declaration order determines the order of Raw entities.
// - Raw resources are not included in the document tree's index children
//   by default.
//
// RawMeta fields:
//
// router: string
// - Public route identifier of the Raw resource.
// - Required and independent of its physical location.
// - The reserved router "index" cannot be used.
// - Raw resources cannot occupy the framework-generated index route.
//
// location: string
// - Physical file or directory location relative to the current directory.
// - Required and must be a relative path.
//
// mime?: string
// - MIME type override for a single Raw file.
// - If omitted, the MIME type is inferred from the file extension.
// - Only applicable to a single-file declaration.
//
// glob?: string[]
// - File matching patterns for a Raw directory.
// - Only applicable to a directory declaration.
//
// exclude?: string[]
// - Patterns or directory names excluded from Raw directory scanning.
// - Only applicable to a directory declaration.
//
// hidden?: boolean
// - Controls whether the Raw resource is included in the Sidebar.
// - Undefined is treated as hidden.
// - Only hidden: false explicitly allows Sidebar inclusion.
// - Hidden Raw resources remain accessible through their Raw URLs.
//
// Raw resource rules:
//
// - Raw declarations may refer to either a single file or a directory.
// - The actual filesystem type is determined during filesystem scanning.
// - A single-file declaration creates a Raw file entity.
// - A directory declaration scans and exposes resources under that directory.
// - Raw directories preserve their original internal directory structure.
// - Files and subdirectories retain their relative paths under the Raw route.
// - Raw directories do not create document tree nodes for their contents.
// - Raw directories do not recursively parse meta.json.
// - Raw directories do not require meta.json.
// - Raw directory contents are treated as resources, not document pages.
// - The Raw router defines the public route prefix for the declared resource.
// - The reserved router "index" cannot be occupied by Raw files or directories.
//
// Structural validation:
//
// RouterMeta:
// - Must be a plain object.
// - Only declared fields are accepted.
// - String fields must contain strings.
// - Boolean fields must contain booleans.
// - pages must be an array of strings.
// - raw must be an array of RawMeta objects.
//
// RawMeta:
// - Must be a plain object.
// - router and location are required non-empty strings.
// - mime must be a string when provided.
// - glob and exclude must be arrays of strings when provided.
// - hidden must be a boolean when provided.
//
// Semantic validation:
//
// - router and label, when provided, must not be empty.
// - User-defined document routers must not use the reserved router "index".
// - pages must not contain empty entries.
// - pages must not contain duplicate entries.
// - Raw router values must not be duplicated within the same Meta.
// - Raw location values must not be duplicated within the same Meta.
// - Raw router values must not use the reserved router "index".
// - Raw location must not be an absolute path.
// - Raw location must not escape the current directory.
// - glob and exclude entries must not be empty.
// - mime cannot be combined with glob or exclude.
// - A redirecting route cannot declare pages or raw resources.
//
// Validation boundary:
//
// This stage is responsible only for reading, parsing, and validating
// Meta configuration.
//
// It returns the validated RouterMeta without constructing RouterEntity
// or resolving inherited settings.
//
// The following checks belong to subsequent filesystem or Forest processing:
//
// - Whether pages entries exist.
// - Whether pages entries refer to files or directories.
// - Whether Raw locations exist.
// - Whether Raw locations refer to files or directories.
// - Whether glob patterns match files.
// - Whether different directories generate conflicting document routers.
// - Whether different Raw declarations generate conflicting Raw routers.
// - Whether generated HTML URLs or Raw URLs conflict.
//
// This stage does not:
//
// - Construct RouterEntity instances.
// - Resolve inherited Entity settings.
// - Scan directories.
// - Recursively parse child Meta files.
// - Expand Raw directories.
// - Generate HTML URLs or Raw URLs.

import path from 'node:path';
import {fs} from '@kumodocs/fs';
import type {ParseContext} from './parse-context';
import type {RouterMeta, RawMeta} from './model';

// Parse the meta.json in the current directory.
//
// The Meta structure and semantics are validated before returning.
//
// This function does not construct RouterEntity instances,
// resolve inherited settings, scan directories, recursively parse
// child Meta files, expand Raw directories, or generate URLs.
export async function parseMeta(context: ParseContext): Promise<RouterMeta> {
  let content: string;

  try {
    content = await readMetaFile(context);
  } catch (error) {
    throw new Error(
      `Failed to read meta.json in "${context.dirPath}": ${errorMessage(error)}`,
      {cause: error},
    );
  }

  let meta: RouterMeta;

  try {
    meta = parseJson(content, context);
  } catch (error) {
    throw new Error(
      `Failed to parse meta.json in "${context.dirPath}": ${errorMessage(error)}`,
      {cause: error},
    );
  }

  try {
    validateMetaStructure(meta, context);
  } catch (error) {
    throw new Error(
      `Invalid meta.json structure in "${context.dirPath}": ${errorMessage(error)}`,
      {cause: error},
    );
  }

  try {
    validateMetaSemantics(meta, context);
  } catch (error) {
    throw new Error(
      `Invalid meta.json configuration in "${context.dirPath}": ${errorMessage(error)}`,
      {cause: error},
    );
  }

  return meta;
}

// Convert an error into a readable message.
function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

// Read meta.json from the current directory.
async function readMetaFile(context: ParseContext): Promise<string> {
  const filePath = path.join(context.dirPath, 'meta.json');
  return fs.readFile(filePath, 'utf-8');
}

// Parse JSON content into RouterMeta.
function parseJson(content: string, context: ParseContext): RouterMeta {
  try {
    return JSON.parse(content) as RouterMeta;
  } catch (error) {
    throw new Error(
      `Invalid JSON in "${context.dirPath}/meta.json": ${errorMessage(error)}`,
      {cause: error},
    );
  }
}

// Validate the root object, allowed fields, and field types.
function validateMetaStructure(meta: RouterMeta, context: ParseContext): void {
  const fail = (message: string): never => {
    throw new Error(`Invalid meta.json in "${context.dirPath}": ${message}`);
  };

  if (typeof meta !== 'object' || meta === null || Array.isArray(meta)) {
    fail('expected a JSON object');
  }

  const value = meta as Record<string, unknown>;

  const allowedKeys = new Set([
    'router',
    'label',
    'baseUrl',
    'pages',
    'hidden',
    'navbarIncluded',
    'defaultOpen',
    'collapsible',
    'appendChildrenToIndex',
    'position',
    'description',
    'redirect',
    'raw',
  ]);

  for (const key of Object.keys(value)) {
    if (!allowedKeys.has(key)) {
      fail(`unknown field "${key}"`);
    }
  }

  const stringFields = [
    'router',
    'label',
    'baseUrl',
    'description',
    'redirect',
  ] as const;

  for (const key of stringFields) {
    const field = value[key];

    if (field !== undefined && typeof field !== 'string') {
      fail(`"${key}" must be a string`);
    }
  }

  const booleanFields = [
    'hidden',
    'navbarIncluded',
    'defaultOpen',
    'collapsible',
    'appendChildrenToIndex',
  ] as const;

  for (const key of booleanFields) {
    const field = value[key];

    if (field !== undefined && typeof field !== 'boolean') {
      fail(`"${key}" must be a boolean`);
    }
  }

  if (value.position !== undefined && typeof value.position !== 'number') {
    fail('"position" must be a number');
  }

  if (value.pages !== undefined) {
    if (
      !Array.isArray(value.pages) ||
      !value.pages.every((page) => typeof page === 'string')
    ) {
      fail('"pages" must be an array of strings');
    }
  }

  if (value.raw !== undefined) {
    validateRawStructure(value.raw, context);
  }
}

// Validate the structure and field types of Raw declarations.
function validateRawStructure(
  value: unknown,
  context: ParseContext,
): asserts value is RawMeta[] {
  const fail = (index: number, message: string): never => {
    throw new Error(
      `Invalid raw[${index}] in meta.json at "${context.dirPath}": ${message}`,
    );
  };

  if (!Array.isArray(value)) {
    throw new Error(
      `Invalid meta.json in "${context.dirPath}": "raw" must be an array`,
    );
  }

  const allowedKeys = new Set([
    'router',
    'location',
    'mime',
    'glob',
    'exclude',
    'hidden',
  ]);

  value.forEach((item: unknown, index: number) => {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      fail(index, 'expected an object');
    }

    const raw = item as Record<string, unknown>;

    for (const key of Object.keys(raw)) {
      if (!allowedKeys.has(key)) {
        fail(index, `unknown field "${key}"`);
      }
    }

    for (const key of ['router', 'location'] as const) {
      if (typeof raw[key] !== 'string') {
        fail(index, `"${key}" is required and must be a string`);
      }
    }

    if (raw.mime !== undefined && typeof raw.mime !== 'string') {
      fail(index, '"mime" must be a string');
    }

    for (const key of ['glob', 'exclude'] as const) {
      if (
        raw[key] !== undefined &&
        (!Array.isArray(raw[key]) ||
          !raw[key].every((pattern: unknown) => typeof pattern === 'string'))
      ) {
        fail(index, `"${key}" must be an array of strings`);
      }
    }

    if (raw.hidden !== undefined && typeof raw.hidden !== 'boolean') {
      fail(index, '"hidden" must be a boolean');
    }
  });
}

// Validate semantic constraints between Meta fields.
function validateMetaSemantics(meta: RouterMeta, context: ParseContext): void {
  const fail = (message: string): never => {
    throw new Error(`Invalid meta.json in "${context.dirPath}": ${message}`);
  };

  if (meta.router !== undefined && meta.router.length === 0) {
    fail('"router" must not be empty');
  }

  if (meta.label !== undefined && meta.label.length === 0) {
    fail('"label" must not be empty');
  }

  if (meta.router === 'index') {
    fail('"router" cannot be "index"; it is a reserved route');
  }

  if (meta.pages !== undefined) {
    const pages = new Set<string>();

    for (const page of meta.pages) {
      if (page.length === 0) {
        fail('"pages" entries must not be empty');
      }

      if (pages.has(page)) {
        fail(`duplicate page "${page}"`);
      }

      pages.add(page);
    }
  }

  if (meta.redirect !== undefined) {
    if (meta.redirect.trim().length === 0) {
      fail('"redirect" must not be empty');
    }

    if (meta.pages !== undefined) {
      fail('"redirect" cannot be declared together with "pages"');
    }

    if (meta.raw !== undefined) {
      fail('"redirect" cannot be declared together with "raw"');
    }
  }

  if (meta.raw !== undefined) {
    validateRawSemantics(meta.raw, context);
  }
}

// Validate semantic constraints of Raw declarations.
function validateRawSemantics(raw: RawMeta[], context: ParseContext): void {
  const fail = (index: number, message: string): never => {
    throw new Error(
      `Invalid raw[${index}] in meta.json at "${context.dirPath}": ${message}`,
    );
  };

  const routers = new Set<string>();
  const locations = new Set<string>();

  raw.forEach((item, index) => {
    if (item.router.length === 0) {
      fail(index, '"router" must not be empty');
    }

    if (item.location.length === 0) {
      fail(index, '"location" must not be empty');
    }

    if (item.router === 'index') {
      fail(index, '"router" cannot be "index"; it is a reserved route');
    }

    if (routers.has(item.router)) {
      fail(index, `duplicate router "${item.router}"`);
    }

    routers.add(item.router);

    if (locations.has(item.location)) {
      fail(index, `duplicate location "${item.location}"`);
    }

    locations.add(item.location);

    if (path.isAbsolute(item.location)) {
      fail(index, '"location" must be a relative path');
    }

    const resolved = path.resolve(context.dirPath, item.location);
    const relative = path.relative(context.dirPath, resolved);

    if (
      relative === '..' ||
      relative.startsWith(`..${path.sep}`) ||
      path.isAbsolute(relative)
    ) {
      fail(index, '"location" must not escape the current directory');
    }

    for (const key of ['glob', 'exclude'] as const) {
      if (item[key]?.some((pattern) => pattern.length === 0)) {
        fail(index, `"${key}" entries must not be empty`);
      }
    }

    if (
      item.mime !== undefined &&
      (item.glob !== undefined || item.exclude !== undefined)
    ) {
      fail(index, '"mime" cannot be combined with "glob" or "exclude"');
    }
  });
}
