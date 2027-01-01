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
// file: parse-workspace.ts
//
// Parse and validate the explicit Forest Workspace configuration.
//
// Processing:
// 1. Read workDir/meta.json.
// 2. Validate the Workspace and Root configuration structures.
// 3. Resolve Root paths against workDir.
// 4. Validate Root directories and URL prefixes.
// 5. Return normalized Root configurations.
//
// Responsibilities:
// - Treat workDir/meta.json as the only Workspace configuration source.
// - Require every Root to be explicitly declared.
// - Reject invalid, escaping, duplicate and nested Root paths.
// - Provide actionable configuration diagnostics.

import path from 'node:path';
import {fs} from '@kumodocs/fs';

export interface WorkspaceRootConfig {
  name: string;
  path: string;
  baseUrl: string;
}

export interface ResolvedWorkspaceRoot {
  name: string;
  dirPath: string;
  baseUrl: string;
}

export interface WorkspaceConfig {
  roots: ResolvedWorkspaceRoot[];
}

interface WorkspaceMeta {
  roots: WorkspaceRootConfig[];
}

interface ResolvedRootPath {
  name: string;
  path: string;
}

// Parse the explicit Workspace configuration at workDir/meta.json.
export async function parseWorkspace(
  workDir: string,
): Promise<WorkspaceConfig> {
  const absoluteWorkDir = path.resolve(workDir);
  const metaPath = path.join(absoluteWorkDir, 'meta.json');

  let content: string;

  try {
    content = await fs.readFile(metaPath, 'utf-8');
  } catch (error) {
    throw new Error(
      `Failed to read Workspace configuration "${metaPath}": ${errorMessage(error)}`,
      {cause: error},
    );
  }

  let value: unknown;

  try {
    // Ignore a UTF-8 BOM if the configuration was saved by an editor
    // that adds one.
    const jsonContent = content.startsWith('\uFEFF')
      ? content.slice(1)
      : content;

    value = JSON.parse(jsonContent);
  } catch (error) {
    throw new Error(
      `Invalid JSON in Workspace configuration "${metaPath}": ${errorMessage(error)}`,
      {cause: error},
    );
  }

  const meta = validateWorkspaceStructure(value, metaPath);

  return resolveWorkspaceRoots(absoluteWorkDir, metaPath, meta);
}

// Validate the Workspace object and all declared Root fields.
function validateWorkspaceStructure(
  value: unknown,
  metaPath: string,
): WorkspaceMeta {
  const fail = (message: string): never => {
    throw new Error(
      `Invalid Workspace configuration "${metaPath}": ${message}`,
    );
  };

  if (!isRecord(value)) {
    return fail('expected a JSON object');
  }

  assertAllowedKeys(value, ['roots'], fail);

  if (!Array.isArray(value.roots) || value.roots.length === 0) {
    return fail('"roots" must be a non-empty array');
  }

  const names = new Set<string>();

  const roots: WorkspaceRootConfig[] = value.roots.map(
    (item: unknown, index: number): WorkspaceRootConfig => {
      const rootLabel = `roots[${index}]`;

      if (!isRecord(item)) {
        return fail(`${rootLabel} must be an object`);
      }

      assertAllowedKeys(item, ['name', 'path', 'baseUrl'], (message) =>
        fail(`${rootLabel}: ${message}`),
      );

      const name = item.name;
      const rootPath = item.path;
      const baseUrl = item.baseUrl;

      if (typeof name !== 'string' || name.trim().length === 0) {
        return fail(`${rootLabel}."name" must be a non-empty string`);
      }

      if (typeof rootPath !== 'string' || rootPath.trim().length === 0) {
        return fail(`${rootLabel}."path" must be a non-empty string`);
      }

      if (typeof baseUrl !== 'string' || baseUrl.trim().length === 0) {
        return fail(`${rootLabel}."baseUrl" must be a non-empty string`);
      }

      if (name.trim() !== name) {
        return fail(
          `${rootLabel}."name" must not contain leading or trailing whitespace`,
        );
      }

      if (names.has(name)) {
        return fail(`${rootLabel} has duplicate Root name "${name}"`);
      }

      names.add(name);

      return {
        name,
        path: rootPath,
        baseUrl,
      };
    },
  );

  return {roots};
}

// Resolve and validate all Root directories before Forest scanning starts.
async function resolveWorkspaceRoots(
  workDir: string,
  metaPath: string,
  meta: WorkspaceMeta,
): Promise<WorkspaceConfig> {
  let realWorkDir: string;

  try {
    const [realPath, workDirStat] = await Promise.all([
      fs.realpath(workDir),
      fs.stat(workDir),
    ]);

    if (!workDirStat.isDirectory()) {
      throw new Error('Workspace path is not a directory');
    }

    realWorkDir = realPath;
  } catch (error) {
    throw new Error(
      `Workspace directory "${workDir}" does not exist or is not accessible: ${errorMessage(error)}`,
      {cause: error},
    );
  }

  const resolved: ResolvedWorkspaceRoot[] = [];
  const realPaths: ResolvedRootPath[] = [];
  const baseUrls = new Map<string, string>();

  for (const root of meta.roots) {
    if (path.isAbsolute(root.path)) {
      throw new Error(
        `Invalid Workspace configuration "${metaPath}": Root "${root.name}" path must be relative to workDir: "${root.path}".`,
      );
    }

    const dirPath = path.resolve(workDir, root.path);

    // Reject paths that lexically escape workDir.
    assertPathInside(workDir, dirPath, metaPath, root.name);

    let rootStat: Awaited<ReturnType<typeof fs.stat>>;
    let realRootPath: string;

    try {
      [rootStat, realRootPath] = await Promise.all([
        fs.stat(dirPath),
        fs.realpath(dirPath),
      ]);
    } catch (error) {
      throw new Error(
        `Workspace Root "${root.name}" directory "${dirPath}" does not exist or cannot be accessed: ${errorMessage(error)}`,
        {cause: error},
      );
    }

    if (!rootStat.isDirectory()) {
      throw new Error(
        `Workspace Root "${root.name}" path is not a directory: "${dirPath}".`,
      );
    }

    // Reject symbolic links that resolve outside the real Workspace directory.
    assertPathInside(realWorkDir, realRootPath, metaPath, root.name);

    // Reject duplicated and nested Root directories after resolving symlinks.
    for (const previous of realPaths) {
      if (
        isSameOrInside(realRootPath, previous.path) ||
        isSameOrInside(previous.path, realRootPath)
      ) {
        throw new Error(
          `Workspace Root paths overlap: "${root.name}" (${realRootPath}) and "${previous.name}" (${previous.path}). Root paths must not be duplicated or nested.`,
        );
      }
    }

    validateBaseUrl(root.baseUrl, metaPath, root.name);

    const previousBaseUrl = baseUrls.get(root.baseUrl);

    if (previousBaseUrl !== undefined) {
      throw new Error(
        `Workspace Roots "${previousBaseUrl}" and "${root.name}" use the same baseUrl "${root.baseUrl}".`,
      );
    }

    baseUrls.set(root.baseUrl, root.name);

    realPaths.push({
      name: root.name,
      path: realRootPath,
    });

    resolved.push({
      name: root.name,
      dirPath,
      baseUrl: root.baseUrl,
    });
  }

  return {roots: resolved};
}

// Validate a Root URL prefix without silently normalizing user input.
function validateBaseUrl(
  baseUrl: string,
  metaPath: string,
  rootName: string,
): void {
  const segments = baseUrl.split('/');

  const invalid =
    !baseUrl.startsWith('/') ||
    baseUrl.startsWith('//') ||
    baseUrl.includes('\\') ||
    baseUrl.includes('?') ||
    baseUrl.includes('#') ||
    baseUrl.includes('%') ||
    baseUrl.trim() !== baseUrl ||
    (baseUrl.length > 1 && baseUrl.endsWith('/')) ||
    /[\u0000-\u001f\u007f]/.test(baseUrl) ||
    segments.some(
      (segment, index) =>
        index > 0 && (segment === '.' || segment === '..' || segment === ''),
    );

  if (invalid) {
    throw new Error(
      `Invalid Workspace configuration "${metaPath}": Root "${rootName}" has invalid baseUrl "${baseUrl}". Expected an absolute URL path such as "/docs/guide" without a trailing slash.`,
    );
  }
}

// Reject paths outside the supplied boundary.
function assertPathInside(
  boundary: string,
  target: string,
  metaPath: string,
  rootName: string,
): void {
  if (!isSameOrInside(boundary, target)) {
    throw new Error(
      `Invalid Workspace configuration "${metaPath}": Root "${rootName}" path escapes workDir: "${target}".`,
    );
  }
}

// Return true when target equals boundary or is below it.
function isSameOrInside(boundary: string, target: string): boolean {
  const relative = path.relative(boundary, target);

  return (
    relative === '' ||
    (relative !== '..' &&
      !relative.startsWith(`..${path.sep}`) &&
      !path.isAbsolute(relative))
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function assertAllowedKeys(
  value: Record<string, unknown>,
  allowed: string[],
  fail: (message: string) => never,
): void {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) {
      fail(`unknown field "${key}"`);
    }
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
