/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {fs} from '@kumodocs/fs';
import {getPublishableRawEntries} from '../registry/rawFiles';
import type {LoadedContent} from '@kumodocs/plugin-content-docs';
import type {IncomingMessage, ServerResponse} from 'node:http';

const MarkdownHeaders = {
  'Content-Type': 'text/markdown; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
};

export function createRawDevMiddleware({
  content,
  siteDir,
  baseUrl,
}: {
  content: LoadedContent;
  siteDir: string;
  baseUrl: string;
}) {
  const entriesByUrl = new Map(
    content.loadedVersions
      .flatMap((version) =>
        getPublishableRawEntries({
          registry: version.registry,
          includeDrafts: true,
          siteDir,
        }),
      )
      .map((entry) => [normalizeRequestPath(entry.publicUrl), entry]),
  );
  const ownedPathPrefixes = getOwnedPathPrefixes(content);

  return function rawDevMiddleware(
    req: IncomingMessage,
    res: ServerResponse,
    next: (error?: unknown) => void,
  ): void {
    void serveRawRequest({
      req,
      res,
      next,
      entriesByUrl,
      ownedPathPrefixes,
      baseUrl,
    }).catch(next);
  };
}

function getOwnedPathPrefixes(content: LoadedContent): string[] {
  return content.loadedVersions.flatMap((version) => {
    if (version.registry.mode === 'multi-root') {
      return version.registry.roots.map((root) =>
        normalizeRequestPath(root.baseUrl),
      );
    }
    return [normalizeRequestPath(version.path)];
  });
}

function pluginOwnsRequest(
  ownedPathPrefixes: string[],
  requestPath: string,
): boolean {
  return ownedPathPrefixes.some((prefix) => {
    if (requestPath === prefix) {
      return true;
    }
    const prefixWithSlash = prefix.endsWith('/') ? prefix : `${prefix}/`;
    return requestPath.startsWith(prefixWithSlash);
  });
}

async function serveRawRequest({
  req,
  res,
  next,
  entriesByUrl,
  ownedPathPrefixes,
  baseUrl,
}: {
  req: IncomingMessage;
  res: ServerResponse;
  next: (error?: unknown) => void;
  entriesByUrl: Map<
    string,
    {publicUrl: string; outputPath: string; sourcePath: string}
  >;
  ownedPathPrefixes: string[];
  baseUrl: string;
}): Promise<void> {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    next();
    return;
  }

  const requestPath = getRequestPath(req.url, baseUrl);
  if (!requestPath) {
    next();
    return;
  }

  const entry = entriesByUrl.get(requestPath);
  if (!entry) {
    // HTML routes share the same prefixes. Only missing Raw files 404 here.
    if (
      isRawFileRequest(requestPath) &&
      pluginOwnsRequest(ownedPathPrefixes, requestPath)
    ) {
      sendNotFound(res);
      return;
    }
    next();
    return;
  }

  const body = await fs.readFile(entry.sourcePath);
  setRawHeaders(res, entry.publicUrl);
  res.statusCode = 200;
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  res.end(body);
}

function getRequestPath(
  url: string | undefined,
  baseUrl: string,
): string | undefined {
  if (!url) {
    return undefined;
  }
  const pathname = decodeURIComponent(url.split(/[?#]/)[0]!);
  if (baseUrl !== '/' && !pathname.startsWith(baseUrl)) {
    return undefined;
  }
  return normalizeRequestPath(pathname);
}

function normalizeRequestPath(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

function isRawFileRequest(requestPath: string): boolean {
  const lastSegment = requestPath.split('/').pop() ?? '';
  return lastSegment.includes('.');
}

function setRawHeaders(res: ServerResponse, publicUrl: string): void {
  if (/\.(?:md|mdx)$/i.test(publicUrl)) {
    for (const [key, value] of Object.entries(MarkdownHeaders)) {
      res.setHeader(key, value);
    }
    return;
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
}

function sendNotFound(res: ServerResponse): void {
  res.statusCode = 404;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.end('Not Found');
}
