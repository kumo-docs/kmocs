/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {afterEach, describe, expect, it, vi} from 'vitest';
import os from 'node:os';
import path from 'node:path';
import {mkdtemp, mkdir, rm, writeFile} from 'node:fs/promises';
import logger from '@kumodocs/logger';
import {fromPartial} from '@total-typescript/shoehorn';
import {DEFAULT_OPTIONS} from '../../options';
import {discoverWorkspace} from '../discover';
import {buildDocumentRegistry} from '../index';
import type {
  DocMetadataBase,
  PluginOptions,
} from '@kumodocs/plugin-content-docs';
import type {LoadContext} from '@kumodocs/types';

const createdDirectories: string[] = [];

async function cleanupWorkspaces() {
  await Promise.all(
    createdDirectories
      .splice(0)
      .map((directory) => rm(directory, {recursive: true, force: true})),
  );
}

describe('discoverWorkspace', () => {
  afterEach(cleanupWorkspaces);

  it('treats a content path without child root metadata as a legacy root', async () => {
    const workspacePath = await createWorkspace({
      'intro.md': '# Intro',
      'guides/hello.md': '# Hello',
    });

    const workspace = await discoverWorkspace(workspacePath);

    expect(workspace.mode).toBe('legacy');
    expect(workspace.roots).toEqual([
      {
        id: '.',
        directory: '.',
        contentPath: workspacePath,
      },
    ]);
  });

  it('discovers immediate child directories with meta.json as roots', async () => {
    const workspacePath = await createWorkspace({
      'application/meta.json': JSON.stringify({
        name: 'Application',
        baseUrl: '/application',
      }),
      'application/index.mdx': '# Application',
      'guides/meta.json': JSON.stringify({
        name: 'Guides',
        baseUrl: '/guides',
      }),
      'guides/index.md': '# Guides',
    });

    const workspace = await discoverWorkspace(workspacePath);

    expect(workspace.mode).toBe('multi-root');
    expect(workspace.roots.map((root) => root.directory)).toEqual([
      'application',
      'guides',
    ]);
  });

  it('rejects Markdown files directly under a multi-root workspace', async () => {
    const workspacePath = await createWorkspace({
      'intro.md': '# Intro',
      'application/meta.json': JSON.stringify({
        name: 'Application',
        baseUrl: '/application',
      }),
      'application/index.mdx': '# Application',
    });

    await expect(discoverWorkspace(workspacePath)).rejects.toThrow(
      /cannot contain Markdown files directly under the workspace/,
    );
  });

  it('warns when an ignored child directory contains documentation files', async () => {
    const workspacePath = await createWorkspace({
      'application/meta.json': JSON.stringify({
        name: 'Application',
        baseUrl: '/application',
      }),
      'application/index.mdx': '# Application',
      'notes/orphan.md': '# Orphan',
    });
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => logger);

    const workspace = await discoverWorkspace(workspacePath);

    expect(workspace.roots.map((root) => root.directory)).toEqual([
      'application',
    ]);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('requires name and baseUrl on discovered roots', async () => {
    const workspacePath = await createWorkspace({
      'application/meta.json': JSON.stringify({
        name: 'Application',
      }),
      'application/index.mdx': '# Application',
    });

    await expect(discoverWorkspace(workspacePath)).rejects.toThrow(
      /must declare baseUrl/,
    );
  });
});

describe('buildDocumentRegistry', () => {
  afterEach(cleanupWorkspaces);

  it('registers multi-root documents with inherited autoInclude and independent URLs', async () => {
    const workspacePath = await createWorkspace({
      'application/meta.json': JSON.stringify({
        name: 'Application',
        baseUrl: '/application',
        autoInclude: true,
        label: 'Application',
        order: 2,
      }),
      'application/index.mdx': '# Application',
      'application/installation.mdx': '# Installation',
      'application/hidden/meta.json': JSON.stringify({
        autoInclude: false,
      }),
      'application/hidden/secret.md': '# Secret',
      'application/hidden/visible.md': '---\nautoInclude: true\n---\n# Visible',
      'guides/meta.json': JSON.stringify({
        name: 'Guides',
        baseUrl: '/guides',
        autoInclude: false,
      }),
      'guides/index.md': '# Guides',
    });

    const registry = await buildDocumentRegistry({
      context: createContext(),
      options: createOptions(),
      versionMetadata: fromPartial({
        path: '/docs',
        contentPath: workspacePath,
      }),
      docs: [
        createDoc({
          id: 'application/index',
          sourceDirName: 'application',
          source: '@site/docs/application/index.mdx',
          permalink: '/docs/application/',
        }),
        createDoc({
          id: 'application/installation',
          sourceDirName: 'application',
          source: '@site/docs/application/installation.mdx',
          permalink: '/docs/application/installation',
        }),
        createDoc({
          id: 'application/hidden/secret',
          sourceDirName: 'application/hidden',
          source: '@site/docs/application/hidden/secret.md',
          permalink: '/docs/application/hidden/secret',
        }),
        createDoc({
          id: 'application/hidden/visible',
          sourceDirName: 'application/hidden',
          source: '@site/docs/application/hidden/visible.md',
          permalink: '/docs/application/hidden/visible',
          frontMatter: {autoInclude: true},
        }),
        createDoc({
          id: 'guides/index',
          sourceDirName: 'guides',
          source: '@site/docs/guides/index.md',
          permalink: '/docs/guides/',
        }),
      ],
    });

    expect(registry.mode).toBe('multi-root');
    expect(registry.roots).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'application',
          navbarIncluded: true,
          label: 'Application',
          order: 2,
        }),
        expect.objectContaining({
          id: 'guides',
          navbarIncluded: false,
        }),
      ]),
    );

    const installation = registry.documents.find(
      (document) => document.id === 'application/installation',
    );
    expect(installation).toMatchObject({
      htmlUrl: '/application/installation',
      rawUrl: '/application/installation.mdx',
      htmlOutputPath: 'application/installation/index.html',
      rawOutputPath: 'application/installation.mdx',
      sidebarIncluded: true,
    });

    const secret = registry.documents.find(
      (document) => document.id === 'application/hidden/secret',
    );
    expect(secret).toMatchObject({
      htmlUrl: '/application/hidden/secret',
      rawUrl: '/application/hidden/secret.md',
      sidebarIncluded: false,
    });

    const visible = registry.documents.find(
      (document) => document.id === 'application/hidden/visible',
    );
    expect(visible).toMatchObject({
      sidebarIncluded: true,
    });

    const guidesIndex = registry.documents.find(
      (document) => document.id === 'guides/index',
    );
    expect(guidesIndex).toMatchObject({
      htmlUrl: '/guides/',
      rawUrl: '/guides/index.md',
      rawOutputPath: 'guides/index.md',
      sidebarIncluded: true,
    });
  });

  it('maps configured raw.files onto public Raw URLs', async () => {
    const workspacePath = await createWorkspace({
      'application/meta.json': JSON.stringify({
        name: 'Application',
        baseUrl: '/application',
        raw: {
          files: {
            'schema.json': './schema.json',
          },
        },
      }),
      'application/index.mdx': '# Application',
      'application/schema.json': '{"ok":true}',
      'application/hidden/meta.json': JSON.stringify({
        raw: {
          files: {
            'notes.txt': 'notes.txt',
          },
        },
      }),
      'application/hidden/notes.txt': 'hidden notes',
    });

    const registry = await buildDocumentRegistry({
      context: createContext(),
      options: createOptions(),
      versionMetadata: fromPartial({
        path: '/docs',
        contentPath: workspacePath,
      }),
      docs: [
        createDoc({
          id: 'application/index',
          sourceDirName: 'application',
          source: '@site/docs/application/index.mdx',
          permalink: '/docs/application/',
        }),
      ],
    });

    expect(registry.rawFiles).toEqual([
      expect.objectContaining({
        publicUrl: '/application/hidden/notes.txt',
        outputPath: 'application/hidden/notes.txt',
        relativeSource: 'application/hidden/notes.txt',
      }),
      expect.objectContaining({
        publicUrl: '/application/schema.json',
        outputPath: 'application/schema.json',
        relativeSource: 'application/schema.json',
      }),
    ]);
  });

  it('rejects Raw file path traversal and Markdown sources', async () => {
    const traversalWorkspace = await createWorkspace({
      'application/meta.json': JSON.stringify({
        name: 'Application',
        baseUrl: '/application',
        raw: {
          files: {
            'schema.json': '../schema.json',
          },
        },
      }),
      'application/index.mdx': '# Application',
      'schema.json': '{}',
    });

    await expect(
      buildDocumentRegistry({
        context: createContext(),
        options: createOptions(),
        versionMetadata: fromPartial({
          path: '/docs',
          contentPath: traversalWorkspace,
        }),
        docs: [
          createDoc({
            id: 'application/index',
            sourceDirName: 'application',
            source: '@site/docs/application/index.mdx',
            permalink: '/docs/application/',
          }),
        ],
      }),
    ).rejects.toThrow(/relative path without ".." segments/);

    const markdownWorkspace = await createWorkspace({
      'application/meta.json': JSON.stringify({
        name: 'Application',
        baseUrl: '/application',
        raw: {
          files: {
            'extra.md': 'extra.md',
          },
        },
      }),
      'application/index.mdx': '# Application',
      'application/extra.md': '# Extra',
    });

    await expect(
      buildDocumentRegistry({
        context: createContext(),
        options: createOptions(),
        versionMetadata: fromPartial({
          path: '/docs',
          contentPath: markdownWorkspace,
        }),
        docs: [
          createDoc({
            id: 'application/index',
            sourceDirName: 'application',
            source: '@site/docs/application/index.mdx',
            permalink: '/docs/application/',
          }),
        ],
      }),
    ).rejects.toThrow(/cannot be a Markdown document/);
  });

  it('keeps excluded documents registered', async () => {
    const workspacePath = await createWorkspace({
      'application/meta.json': JSON.stringify({
        name: 'Application',
        baseUrl: '/application',
      }),
      'application/hidden.md': '---\nautoInclude: false\n---\n# Hidden',
    });

    const registry = await buildDocumentRegistry({
      context: createContext(),
      options: createOptions(),
      versionMetadata: fromPartial({
        path: '/docs',
        contentPath: workspacePath,
      }),
      docs: [
        createDoc({
          id: 'application/hidden',
          sourceDirName: 'application',
          source: '@site/docs/application/hidden.md',
          permalink: '/docs/application/hidden',
          frontMatter: {autoInclude: false},
        }),
      ],
    });

    expect(registry.documents).toHaveLength(1);
    expect(registry.documents[0]).toMatchObject({
      id: 'application/hidden',
      sidebarIncluded: false,
      htmlUrl: '/application/hidden',
    });
  });

  it('reports duplicate root baseUrl values', async () => {
    const workspacePath = await createWorkspace({
      'application/meta.json': JSON.stringify({
        name: 'Application',
        baseUrl: '/shared',
      }),
      'application/index.mdx': '# Application',
      'guides/meta.json': JSON.stringify({
        name: 'Guides',
        baseUrl: '/shared',
      }),
      'guides/index.md': '# Guides',
    });

    await expect(
      buildDocumentRegistry({
        context: createContext(),
        options: createOptions(),
        versionMetadata: fromPartial({
          path: '/docs',
          contentPath: workspacePath,
        }),
        docs: [
          createDoc({
            id: 'application/index',
            sourceDirName: 'application',
            source: '@site/docs/application/index.mdx',
            permalink: '/docs/application/',
          }),
          createDoc({
            id: 'guides/index',
            sourceDirName: 'guides',
            source: '@site/docs/guides/index.md',
            permalink: '/docs/guides/',
          }),
        ],
      }),
    ).rejects.toThrow(/duplicate baseUrl/);
  });

  it('reports colliding document HTML URLs', async () => {
    const workspacePath = await createWorkspace({
      'application/meta.json': JSON.stringify({
        name: 'Application',
        baseUrl: '/application',
      }),
      'application/one.md': '---\nslug: /same\n---\n# One',
      'application/two.md': '---\nslug: /same\n---\n# Two',
    });

    await expect(
      buildDocumentRegistry({
        context: createContext(),
        options: createOptions(),
        versionMetadata: fromPartial({
          path: '/docs',
          contentPath: workspacePath,
        }),
        docs: [
          createDoc({
            id: 'application/one',
            sourceDirName: 'application',
            source: '@site/docs/application/one.md',
            permalink: '/docs/application/one',
            frontMatter: {slug: '/same'},
          }),
          createDoc({
            id: 'application/two',
            sourceDirName: 'application',
            source: '@site/docs/application/two.md',
            permalink: '/docs/application/two',
            frontMatter: {slug: '/same'},
          }),
        ],
      }),
    ).rejects.toThrow(/HTML URLs collide/);
  });

  it('preserves legacy permalinks as registry HTML URLs', async () => {
    const workspacePath = await createWorkspace({
      'intro.md': '# Intro',
    });

    const registry = await buildDocumentRegistry({
      context: createContext(),
      options: createOptions(),
      versionMetadata: fromPartial({
        path: '/docs',
        contentPath: workspacePath,
      }),
      docs: [
        createDoc({
          id: 'intro',
          sourceDirName: '.',
          source: '@site/docs/intro.md',
          permalink: '/docs/intro',
        }),
      ],
    });

    expect(registry.mode).toBe('legacy');
    expect(registry.documents[0]).toMatchObject({
      htmlUrl: '/docs/intro',
      rawUrl: '/docs/intro.md',
      rawOutputPath: 'docs/intro.md',
    });
  });
});

async function createWorkspace(files: Record<string, string>): Promise<string> {
  const workspacePath = await mkdtemp(
    path.join(os.tmpdir(), 'kumodocs-registry-'),
  );
  createdDirectories.push(workspacePath);

  for (const [relativePath, content] of Object.entries(files)) {
    const target = path.join(workspacePath, relativePath);
    await mkdir(path.dirname(target), {recursive: true});
    await writeFile(target, content, 'utf-8');
  }

  return workspacePath;
}

function createContext(): LoadContext {
  return fromPartial({
    baseUrl: '/',
  });
}

function createOptions(): PluginOptions {
  return fromPartial({
    ...DEFAULT_OPTIONS,
  });
}

function createDoc({
  id,
  sourceDirName,
  source,
  permalink,
  frontMatter = {},
}: {
  id: string;
  sourceDirName: string;
  source: string;
  permalink: string;
  frontMatter?: DocMetadataBase['frontMatter'];
}): DocMetadataBase {
  return fromPartial({
    id,
    sourceDirName,
    source,
    permalink,
    slug: permalink.replace(/^\/docs/, '') || '/',
    frontMatter,
    draft: false,
  });
}
