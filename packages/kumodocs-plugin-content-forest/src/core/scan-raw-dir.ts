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
// file: scan-raw-dir.ts
//
// Scan Raw resources declared in the current directory's RouterMeta.
//
// Processing:
// 1. Process Raw declarations in their original order.
// 2. Resolve each location relative to the current directory.
// 3. Inspect the target filesystem entry.
// 4. Create a Raw File Entity for a file target.
// 5. Recursively scan a directory target.
// 6. Apply exclude patterns and glob patterns.
// 7. Preserve the directory structure of included files.
// 8. Assign MIME types to Raw File Entities.
// 9. Return the Raw root Entities.
//
// Responsibilities:
// - Scan declared Raw resources.
// - Match glob and exclude patterns.
// - Construct Raw File and Directory Entities.
// - Infer MIME types.
//
// Raw directory contents are treated as files and directories.
// No Meta parsing is performed inside Raw directories.

import path from 'node:path';
import {fs} from '@kumodocs/fs';

import {RouterEntity, routerTypes} from './model';
import type {RouterMeta} from './model';
import type {ParseContext} from './parse-context';

interface ScanOptions {
  rootPath: string;
  glob?: RegExp[];
  exclude: RegExp[];
}

export async function scanRawDir(
  context: ParseContext,
  meta: RouterMeta,
): Promise<RouterEntity[]> {
  const entities: RouterEntity[] = [];

  for (const [order, raw] of (meta.raw ?? []).entries()) {
    const targetPath = path.resolve(context.dirPath, raw.location);
    await assertRawPathWithin(context.dirPath, targetPath, raw.router);

    let targetStat;
    try {
      targetStat = await fs.lstat(targetPath);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new Error(
        `Raw resource "${raw.router}" at "${raw.location}" ` +
          `does not exist in "${context.dirPath}": ${detail}`,
        {cause: error},
      );
    }

    if (targetStat.isSymbolicLink()) {
      throw new Error(
        `Raw resource "${raw.router}" at "${raw.location}" must not be a symbolic link.`,
      );
    }

    if (targetStat.isFile()) {
      entities.push(
        createRawFileEntity(
          raw.router,
          targetPath,
          order,
          raw.hidden !== false,
          raw.mime,
        ),
      );
      continue;
    }

    if (!targetStat.isDirectory()) {
      throw new Error(
        `Raw resource "${raw.router}" at "${raw.location}" is neither a regular file nor a directory.`,
      );
    }

    const options: ScanOptions = {
      rootPath: targetPath,
      glob: raw.glob?.map(globToRegExp),
      exclude: (raw.exclude ?? []).map(globToRegExp),
    };

    entities.push(
      new RouterEntity({
        router: raw.router,
        fileName: path.basename(targetPath),
        label: path.basename(targetPath),
        type: routerTypes.Directory,
        order,
        hidden: raw.hidden !== false,
        RawResource: true,
        children: await scanDirectory(targetPath, options),
      }),
    );
  }

  return entities;
}

async function scanDirectory(
  dirPath: string,
  options: ScanOptions,
): Promise<RouterEntity[]> {
  const entries = await fs.readdir(dirPath, {withFileTypes: true});
  const entities: RouterEntity[] = [];

  entries.sort((a, b) => a.name.localeCompare(b.name));

  for (const [entryOrder, entry] of entries.entries()) {
    const entryPath = path.join(dirPath, entry.name);
    const relativePath = toPosixPath(
      path.relative(options.rootPath, entryPath),
    );

    if (matchesAny(options.exclude, entry.name, relativePath)) {
      continue;
    }

    if (entry.isSymbolicLink()) {
      throw new Error(
        `Symbolic link "${entryPath}" is not supported inside Raw resources.`,
      );
    }

    if (entry.isDirectory()) {
      entities.push(
        new RouterEntity({
          router: entry.name,
          fileName: entry.name,
          label: entry.name,
          type: routerTypes.Directory,
          order: entryOrder,
          RawResource: true,
          children: await scanDirectory(entryPath, options),
        }),
      );
      continue;
    }

    if (!entry.isFile()) {
      throw new Error(
        `Unsupported filesystem entry "${entryPath}" inside Raw resources.`,
      );
    }

    if (options.glob && !matchesAny(options.glob, entry.name, relativePath)) {
      continue;
    }

    entities.push(
      createRawFileEntity(entry.name, entryPath, entryOrder, false),
    );
  }

  return entities;
}

function createRawFileEntity(
  router: string,
  filePath: string,
  order: number,
  hidden: boolean,
  mime?: string,
): RouterEntity {
  const fileName = path.basename(filePath);

  return new RouterEntity({
    router,
    fileName,
    label: fileName,
    type: routerTypes.File,
    order,
    hidden,
    RawResource: true,
    mime: mime ?? getMimeType(fileName),
  });
}

async function assertRawPathWithin(
  basePath: string,
  targetPath: string,
  router: string,
): Promise<void> {
  const base = path.resolve(basePath);
  const target = path.resolve(targetPath);
  const relativePath = path.relative(base, target);

  if (
    relativePath === '..' ||
    relativePath.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relativePath)
  ) {
    throw new Error(
      `Raw resource "${router}" resolves outside its declaring directory: ` +
        `"${target}" is not within "${base}".`,
    );
  }

  // Reject symlinks in intermediate path components as well as
  // the final target. Checking only lstat(target) is insufficient.
  let current = base;

  for (const segment of relativePath.split(path.sep).filter(Boolean)) {
    current = path.join(current, segment);

    const stat = await fs.lstat(current);

    if (stat.isSymbolicLink()) {
      throw new Error(
        `Raw resource "${router}" contains a symbolic link: "${current}".`,
      );
    }
  }

  const [realBase, realTarget] = await Promise.all([
    fs.realpath(base),
    fs.realpath(target),
  ]);

  const realRelative = path.relative(realBase, realTarget);

  if (
    realRelative === '..' ||
    realRelative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(realRelative)
  ) {
    throw new Error(
      `Raw resource "${router}" resolves outside its declaring directory.`,
    );
  }
}

function matchesAny(
  patterns: RegExp[],
  fileName: string,
  relativePath: string,
): boolean {
  return patterns.some(
    (pattern) =>
      testPattern(pattern, fileName) || testPattern(pattern, relativePath),
  );
}

function testPattern(pattern: RegExp, value: string): boolean {
  pattern.lastIndex = 0;
  return pattern.test(value);
}

function toPosixPath(value: string): string {
  return value.split(path.sep).join('/');
}

function globToRegExp(glob: string): RegExp {
  let pattern = '^';

  for (let i = 0; i < glob.length; i++) {
    const char = glob[i];

    if (char === undefined) {
      continue;
    }

    if (char === '*') {
      if (glob[i + 1] === '*') {
        pattern += '.*';
        i++;
      } else {
        pattern += '[^/]*';
      }
      continue;
    }

    if (char === '?') {
      pattern += '[^/]';
      continue;
    }

    pattern += char.replace(/[|\\{}()[\]^$+?.]/g, '\\$&');
  }

  pattern += '$';
  return new RegExp(pattern);
}

function getMimeType(fileName: string): string | undefined {
  const extension = path.extname(fileName).toLowerCase();

  const mimeTypes: Record<string, string> = {
    '.avif': 'image/avif',
    '.bmp': 'image/bmp',
    '.css': 'text/css',
    '.csv': 'text/csv',
    '.gif': 'image/gif',
    '.htm': 'text/html',
    '.html': 'text/html',
    '.ico': 'image/x-icon',
    '.jpeg': 'image/jpeg',
    '.jpg': 'image/jpeg',
    '.js': 'text/javascript',
    '.json': 'application/json',
    '.md': 'text/markdown',
    '.mjs': 'text/javascript',
    '.mp3': 'audio/mpeg',
    '.mp4': 'video/mp4',
    '.pdf': 'application/pdf',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.txt': 'text/plain',
    '.wasm': 'application/wasm',
    '.webm': 'video/webm',
    '.webp': 'image/webp',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.xml': 'application/xml',
    '.yaml': 'application/yaml',
    '.yml': 'application/yaml',
    '.zip': 'application/zip',
  };

  return mimeTypes[extension];
}
