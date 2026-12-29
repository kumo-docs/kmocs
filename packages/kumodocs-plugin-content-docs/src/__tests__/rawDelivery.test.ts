/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {afterEach, describe, expect, it} from 'vitest';
import {spawn} from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import {cp, mkdtemp, readFile, rm, symlink} from 'node:fs/promises';
import os from 'node:os';
import {pathExists} from '@kumodocs/fs';
import {createServeRequestHandler} from '@kumodocs/core/src/commands/serve/requestHandler';
import {listenToServer} from '@kumodocs/core/src/commands/serve/listenToServer';
import type {AddressInfo} from 'node:net';

const fixtureDir = path.join(__dirname, '__fixtures__', 'multi-root-site');
const repoRoot = path.resolve(__dirname, '../../../..');
const cliPath = path.join(repoRoot, 'packages/kumodocs/bin/kumodocs.mjs');
const createdDirectories: string[] = [];

describe('multi-root Phase 3 Raw delivery', () => {
  afterEach(async () => {
    await Promise.all(
      createdDirectories
        .splice(0)
        .map((directory) => rm(directory, {recursive: true, force: true})),
    );
  });

  it('builds HTML and original Raw artifacts, then serves Raw URLs', async () => {
    const {siteDir, outDir} = await buildFixtureSite();

    await expectHtmlAndRawPair({
      outDir,
      htmlPath: 'application/installation/index.html',
      rawPath: 'application/installation.mdx',
      sourcePath: path.join(siteDir, 'docs/application/installation.mdx'),
    });
    await expectHtmlAndRawPair({
      outDir,
      htmlPath: 'guides/index.html',
      rawPath: 'guides/index.md',
      sourcePath: path.join(siteDir, 'docs/guides/index.md'),
    });
    await expectHtmlAndRawPair({
      outDir,
      htmlPath: 'application/index.html',
      rawPath: 'application/index.mdx',
      sourcePath: path.join(siteDir, 'docs/application/index.mdx'),
    });
    await expectHtmlAndRawPair({
      outDir,
      htmlPath: 'application/excluded/index.html',
      rawPath: 'application/excluded.md',
      sourcePath: path.join(siteDir, 'docs/application/excluded.md'),
    });

    await expect(
      pathExists(path.join(outDir, 'application/draft.mdx')),
    ).resolves.toBe(false);
    await expect(
      readFile(path.join(outDir, 'application/schema.json'), 'utf-8'),
    ).resolves.toBe(
      await readFile(
        path.join(siteDir, 'docs/application/schema.json'),
        'utf-8',
      ),
    );

    await withServe(outDir, async (origin) => {
      const installation = await fetch(
        `${origin}/application/installation.mdx`,
      );
      expect(installation.status).toBe(200);
      expect(installation.headers.get('content-type')).toBe(
        'text/markdown; charset=utf-8',
      );
      expect(installation.headers.get('x-content-type-options')).toBe(
        'nosniff',
      );
      await expect(installation.text()).resolves.toBe(
        await readFile(
          path.join(siteDir, 'docs/application/installation.mdx'),
          'utf-8',
        ),
      );

      const head = await fetch(`${origin}/application/installation.mdx`, {
        method: 'HEAD',
      });
      expect(head.status).toBe(200);
      await expect(head.text()).resolves.toBe('');

      const missing = await fetch(`${origin}/application/missing.md`);
      expect(missing.status).toBe(404);

      const draft = await fetch(`${origin}/application/draft.mdx`);
      expect(draft.status).toBe(404);
    });
  }, 120_000);

  it('removes stale Raw artifacts after a source document is deleted', async () => {
    const {siteDir, outDir} = await buildFixtureSite();
    await expect(
      pathExists(path.join(outDir, 'application/installation.mdx')),
    ).resolves.toBe(true);

    await rm(path.join(siteDir, 'docs/application/installation.mdx'));
    await buildSite(siteDir, outDir);

    await expect(
      pathExists(path.join(outDir, 'application/installation.mdx')),
    ).resolves.toBe(false);
    await expect(
      pathExists(path.join(outDir, 'application/installation/index.html')),
    ).resolves.toBe(false);
  }, 120_000);
});

async function buildFixtureSite(): Promise<{siteDir: string; outDir: string}> {
  const siteDir = await mkdtemp(path.join(os.tmpdir(), 'kumodocs-raw-site-'));
  createdDirectories.push(siteDir);
  await cp(fixtureDir, siteDir, {recursive: true});
  await symlink(
    path.join(repoRoot, 'node_modules'),
    path.join(siteDir, 'node_modules'),
  );
  const outDir = path.join(siteDir, 'build');
  await buildSite(siteDir, outDir);
  return {siteDir, outDir};
}

async function buildSite(siteDir: string, outDir: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [cliPath, 'build', siteDir, '--out-dir', outDir],
      {stdio: 'inherit'},
    );
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(new Error(`kumodocs build failed with exit code ${code}`));
    });
  });
}

async function expectHtmlAndRawPair({
  outDir,
  htmlPath,
  rawPath,
  sourcePath,
}: {
  outDir: string;
  htmlPath: string;
  rawPath: string;
  sourcePath: string;
}): Promise<void> {
  await expect(pathExists(path.join(outDir, htmlPath))).resolves.toBe(true);
  await expect(readFile(path.join(outDir, rawPath), 'utf-8')).resolves.toBe(
    await readFile(sourcePath, 'utf-8'),
  );
}

async function withServe(
  outDir: string,
  callback: (origin: string) => Promise<void>,
): Promise<void> {
  const handleRequest = createServeRequestHandler({
    outDir,
    baseUrl: '/',
    trailingSlash: undefined,
  });
  const server = http.createServer((req, res) => {
    void handleRequest(req, res);
  });
  await listenToServer({server, host: '127.0.0.1', port: 0});
  try {
    const {port} = server.address() as AddressInfo;
    await callback(`http://127.0.0.1:${port}`);
  } finally {
    server.closeAllConnections();
    server.close();
  }
}
