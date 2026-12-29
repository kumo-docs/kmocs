/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {describe, expect, it} from 'vitest';
import {createRawDevMiddleware} from '../middleware';
import type {LoadedContent} from '@kumodocs/plugin-content-docs';
import type {IncomingMessage, ServerResponse} from 'node:http';

function createContent({
  path,
  rawUrl,
  source,
}: {
  path: string;
  rawUrl: string;
  source: string;
}): LoadedContent {
  return {
    loadedVersions: [
      {
        path,
        registry: {
          mode: 'legacy',
          workspacePath: '',
          roots: [],
          directories: [],
          documents: [
            {
              rawUrl,
              rawOutputPath: rawUrl.replace(/^\//, ''),
              source,
              draft: false,
            },
          ],
          rawFiles: [],
        },
      },
    ],
  } as unknown as LoadedContent;
}

async function requestRaw({
  content,
  url,
}: {
  content: LoadedContent;
  url: string;
}): Promise<{statusCode: number; ended: boolean; nextCalled: boolean}> {
  const middleware = createRawDevMiddleware({
    content,
    siteDir: '/site',
    baseUrl: '/',
  });
  let nextCalled = false;
  const res = {
    statusCode: 200,
    headers: {} as Record<string, string>,
    setHeader(name: string, value: string) {
      this.headers[name] = value;
    },
    end() {
      this.ended = true;
    },
    ended: false,
  };
  await new Promise<void>((resolve, reject) => {
    middleware(
      {method: 'GET', url} as IncomingMessage,
      res as unknown as ServerResponse,
      (error?: unknown) => {
        if (error) {
          reject(error);
          return;
        }
        nextCalled = true;
        resolve();
      },
    );
    setTimeout(resolve, 20);
  });
  return {statusCode: res.statusCode, ended: res.ended, nextCalled};
}

describe('createRawDevMiddleware', () => {
  it('passes unknown Raw URLs to the next docs plugin instance', async () => {
    const result = await requestRaw({
      content: createContent({
        path: '/docs',
        rawUrl: '/docs/installation.mdx',
        source: '@site/docs/installation.mdx',
      }),
      url: '/tests/multi-root/application/index.mdx',
    });

    expect(result.nextCalled).toBe(true);
    expect(result.statusCode).toBe(200);
  });

  it('answers 404 for a missing Raw URL owned by this plugin', async () => {
    const result = await requestRaw({
      content: createContent({
        path: '/docs',
        rawUrl: '/docs/installation.mdx',
        source: '@site/docs/installation.mdx',
      }),
      url: '/docs/missing.mdx',
    });

    expect(result.nextCalled).toBe(false);
    expect(result.statusCode).toBe(404);
  });

  it('passes owned HTML routes to the next middleware', async () => {
    const result = await requestRaw({
      content: createContent({
        path: '/docs',
        rawUrl: '/docs/installation.mdx',
        source: '@site/docs/installation.mdx',
      }),
      url: '/docs/installation',
    });

    expect(result.nextCalled).toBe(true);
    expect(result.statusCode).toBe(200);
  });
});
