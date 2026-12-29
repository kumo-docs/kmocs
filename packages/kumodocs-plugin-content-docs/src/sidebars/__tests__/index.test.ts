/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {describe, expect, it, vi} from 'vitest';
import path from 'node:path';
import {mkdtemp, mkdir, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {createSlugger} from '@kumodocs/utils';
import {loadSidebars, DisabledSidebars} from '../index';
import {DefaultSidebarItemsGenerator} from '../generator';
import type {SidebarProcessorParams} from '../types';
import type {DocMetadata, VersionMetadata} from '@kumodocs/plugin-content-docs';

describe('loadSidebars', () => {
  const fixtureDir = path.join(__dirname, '__fixtures__', 'sidebars');
  const params: SidebarProcessorParams = {
    sidebarItemsGenerator: DefaultSidebarItemsGenerator,
    numberPrefixParser: (filename) => ({filename}),
    docs: [
      {
        source: '@site/docs/foo/bar.md',
        sourceDirName: 'foo',
        id: 'bar',
        frontMatter: {},
      },
    ] as DocMetadata[],
    drafts: [],
    version: {
      path: 'version',
      contentPath: path.join(fixtureDir, 'docs'),
      contentPathLocalized: path.join(fixtureDir, 'docs'),
    } as VersionMetadata,
    categoryLabelSlugger: {slug: (v) => v},
    sidebarOptions: {sidebarCollapsed: true, sidebarCollapsible: true},
  };
  it('sidebars with known sidebar item type', async () => {
    const sidebarPath = path.join(fixtureDir, 'sidebars.json');
    const result = await loadSidebars(sidebarPath, params);
    expect(result).toMatchSnapshot();
  });

  it('sidebars with some draft items', async () => {
    const sidebarPath = path.join(fixtureDir, 'sidebars.json');
    const paramsWithDrafts: SidebarProcessorParams = {
      ...params,
      drafts: [{id: 'foo/baz'} as DocMetadata, {id: 'hello'} as DocMetadata],
    };
    const result = await loadSidebars(sidebarPath, paramsWithDrafts);
    expect(result).toMatchSnapshot();
  });

  it('sidebars with deep level of category', async () => {
    const sidebarPath = path.join(fixtureDir, 'sidebars-category.js');
    const result = await loadSidebars(sidebarPath, params);
    expect(result).toMatchSnapshot();
  });

  it('sidebars shorthand and longhand lead to exact same sidebar', async () => {
    const sidebarPath1 = path.join(fixtureDir, 'sidebars-category.js');
    const sidebarPath2 = path.join(
      fixtureDir,
      'sidebars-category-shorthand.js',
    );
    const sidebar1 = await loadSidebars(sidebarPath1, params);
    const sidebar2 = await loadSidebars(sidebarPath2, params);
    expect(sidebar1).toEqual(sidebar2);
  });

  it('sidebars with category but category.items is not an array', async () => {
    const sidebarPath = path.join(
      fixtureDir,
      'sidebars-category-wrong-items.json',
    );
    await expect(() =>
      loadSidebars(sidebarPath, params),
    ).rejects.toThrowErrorMatchingInlineSnapshot(
      `[Error: Invalid sidebar items collection \`"doc1"\` in \`items\` of the category Category Label: it must either be an array of sidebar items or a shorthand notation (which doesn't contain a \`type\` property). See https://kumodocs.io/docs/sidebar/items for all valid syntaxes.]`,
    );
  });

  it('sidebars with first level not a category', async () => {
    const sidebarPath = path.join(
      fixtureDir,
      'sidebars-first-level-not-category.js',
    );
    const result = await loadSidebars(sidebarPath, params);
    expect(result).toMatchSnapshot();
  });

  it('sidebars link', async () => {
    const sidebarPath = path.join(fixtureDir, 'sidebars-link.json');
    const result = await loadSidebars(sidebarPath, params);
    expect(result).toMatchSnapshot();
  });

  it('nonexistent path', async () => {
    await expect(loadSidebars('bad/path', params)).resolves.toEqual(
      DisabledSidebars,
    );
  });

  it('undefined path', async () => {
    await expect(loadSidebars(undefined, params)).resolves.toMatchSnapshot();
  });

  it('literal false path', async () => {
    await expect(loadSidebars(false, params)).resolves.toEqual(
      DisabledSidebars,
    );
  });

  it('sidebars with category.collapsed property', async () => {
    const sidebarPath = path.join(fixtureDir, 'sidebars-collapsed.json');
    const result = await loadSidebars(sidebarPath, params);
    expect(result).toMatchSnapshot();
  });

  it('sidebars with category.collapsed property at first level', async () => {
    const sidebarPath = path.join(
      fixtureDir,
      'sidebars-collapsed-first-level.json',
    );
    const result = await loadSidebars(sidebarPath, params);
    expect(result).toMatchSnapshot();
  });

  it('loads sidebars with index-only categories', async () => {
    const sidebarPath = path.join(fixtureDir, 'sidebars-category-index.json');
    const result = await loadSidebars(sidebarPath, {
      ...params,
      docs: [
        {
          id: 'tutorials/tutorial-basics',
          source: '@site/docs/tutorials/tutorial-basics/index.md',
          sourceDirName: 'tutorials/tutorial-basics',
          frontMatter: {},
        },
      ] as DocMetadata[],
    });
    expect(result).toMatchSnapshot();
  });

  it('loads sidebars with interspersed draft items', async () => {
    const sidebarPath = path.join(fixtureDir, 'sidebars-drafts.json');
    const result = await loadSidebars(sidebarPath, {
      ...params,
      drafts: [{id: 'draft1'}, {id: 'draft2'}, {id: 'draft3'}] as DocMetadata[],
      categoryLabelSlugger: createSlugger(),
    });
    expect(result).toMatchSnapshot();
  });

  it('duplicate category metadata files', async () => {
    using warn = vi.spyOn(console, 'warn');
    using error = vi.spyOn(console, 'error');

    const sidebarPath = path.join(
      fixtureDir,
      'sidebars-collapsed-first-level.json',
    );
    await expect(() =>
      loadSidebars(sidebarPath, {
        ...params,
        version: {
          contentPath: path.join(fixtureDir, 'invalid-docs'),
          contentPathLocalized: path.join(fixtureDir, 'invalid-docs'),
        } as VersionMetadata,
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(
      `[ValidationError: "foo" is not allowed]`,
    );
    expect(warn).toHaveBeenCalledWith(
      expect.stringMatching(
        /.*\[WARNING\].* There are more than one category metadata files for .*foo.*: foo\/_category_.json, foo\/_category_.yml. The behavior is undetermined./,
      ),
    );
    expect(error).toHaveBeenCalledWith(
      expect.stringMatching(
        /.*\[ERROR\].* The docs sidebar category metadata file .*foo\/_category_.json.* looks invalid!/,
      ),
    );
  });

  async function createMetadataFixture(
    metadata: Record<string, unknown>,
    extraFiles: Record<string, string> = {},
  ): Promise<string> {
    const contentPath = await mkdtemp(
      path.join(tmpdir(), 'kumodocs-sidebar-meta-'),
    );

    for (const [directory, value] of Object.entries(metadata)) {
      const targetDir =
        directory === '.' ? contentPath : path.join(contentPath, directory);

      await mkdir(targetDir, {recursive: true});
      await writeFile(
        path.join(targetDir, 'meta.json'),
        JSON.stringify(value),
        'utf-8',
      );
    }

    for (const [relativePath, content] of Object.entries(extraFiles)) {
      const target = path.join(contentPath, relativePath);
      await mkdir(path.dirname(target), {recursive: true});
      await writeFile(target, content, 'utf-8');
    }

    return contentPath;
  }

  async function removeMetadataFixture(contentPath: string) {
    await rm(contentPath, {recursive: true, force: true});
  }

  function createMetadataDocs(): DocMetadata[] {
    return [
      {
        id: 'foo/intro',
        source: '@site/docs/foo/intro.md',
        sourceDirName: 'foo',
        frontMatter: {},
      },
      {
        id: 'foo/advanced',
        source: '@site/docs/foo/advanced.md',
        sourceDirName: 'foo',
        frontMatter: {},
      },
      {
        id: 'foo/extra',
        source: '@site/docs/foo/extra.md',
        sourceDirName: 'foo',
        frontMatter: {},
      },
      {
        id: 'bar/overview',
        source: '@site/docs/bar/overview.md',
        sourceDirName: 'bar',
        frontMatter: {},
      },
    ] as DocMetadata[];
  }

  it('orders root and nested directories using meta.json pages', async () => {
    const contentPath = await createMetadataFixture({
      '.': {pages: ['bar', 'foo']},
      foo: {
        title: 'Foo Guide',
        pages: ['advanced', '...', 'intro'],
        defaultOpen: true,
        collapsible: false,
      },
    });

    try {
      const result = await loadSidebars(undefined, {
        ...params,
        docs: createMetadataDocs(),
        version: {
          ...params.version,
          contentPath,
          contentPathLocalized: contentPath,
        } as VersionMetadata,
      });

      const items = result.defaultSidebar;
      expect(items).toBeDefined();
      if (!items) {
        throw new Error('Expected a generated default sidebar');
      }
      expect(
        items.map((item) =>
          item.type === 'category' ? item.label : item.type,
        ),
      ).toEqual(['bar', 'Foo Guide']);

      const foo = items.find(
        (item) => item.type === 'category' && item.label === 'Foo Guide',
      );

      expect(foo?.type).toBe('category');
      if (foo?.type !== 'category') {
        throw new Error('Expected Foo Guide to be a category');
      }

      expect(foo.collapsible).toBe(false);
      expect(foo.collapsed).toBe(false);
      expect(
        foo.items.map((item) => (item.type === 'doc' ? item.id : item.type)),
      ).toEqual(['foo/advanced', 'foo/extra', 'foo/intro']);
    } finally {
      await removeMetadataFixture(contentPath);
    }
  });

  it('appends unlisted entries when pages has no ellipsis', async () => {
    const contentPath = await createMetadataFixture({
      foo: {pages: ['intro']},
    });

    try {
      const result = await loadSidebars(undefined, {
        ...params,
        docs: createMetadataDocs(),
        version: {
          ...params.version,
          contentPath,
          contentPathLocalized: contentPath,
        } as VersionMetadata,
      });

      const foo = result.defaultSidebar?.find(
        (item) => item.type === 'category' && item.label === 'foo',
      );

      expect(foo?.type).toBe('category');
      if (foo?.type !== 'category') {
        throw new Error('Expected foo to be a category');
      }

      expect(
        foo.items.map((item) => (item.type === 'doc' ? item.id : item.type)),
      ).toEqual(['foo/intro', 'foo/advanced', 'foo/extra']);
    } finally {
      await removeMetadataFixture(contentPath);
    }
  });

  it('keeps category metadata compatibility and gives meta.json title priority', async () => {
    const contentPath = await createMetadataFixture(
      {
        foo: {title: 'Directory Title'},
      },
      {
        'foo/_category_.json': JSON.stringify({
          label: 'Category Title',
          collapsed: true,
          collapsible: true,
        }),
      },
    );

    try {
      const result = await loadSidebars(undefined, {
        ...params,
        docs: createMetadataDocs(),
        version: {
          ...params.version,
          contentPath,
          contentPathLocalized: contentPath,
        } as VersionMetadata,
      });

      const foo = Object.values(result)
        .flat()
        .find(
          (item) =>
            item.type === 'category' &&
            item.items.some(
              (child) => child.type === 'doc' && child.id === 'foo/intro',
            ),
        );

      expect(foo?.type).toBe('category');
      if (foo?.type !== 'category') {
        throw new Error('Expected foo to be a category');
      }

      expect(foo.label).toBe('Directory Title');
      expect(foo.collapsed).toBe(true);
      expect(foo.collapsible).toBe(true);
    } finally {
      await removeMetadataFixture(contentPath);
    }
  });

  it('rejects duplicate and unknown page entries', async () => {
    for (const pages of [['intro', 'intro'], ['missing']]) {
      const contentPath = await createMetadataFixture({
        foo: {pages},
      });

      try {
        await expect(
          loadSidebars(undefined, {
            ...params,
            docs: createMetadataDocs(),
            version: {
              ...params.version,
              contentPath,
              contentPathLocalized: contentPath,
            } as VersionMetadata,
          }),
        ).rejects.toThrow(
          pages[0] === 'missing' ? /Unknown page/ : /Duplicate page/,
        );
      } finally {
        await removeMetadataFixture(contentPath);
      }
    }
  });

  it('rejects invalid directory page paths and repeated ellipsis', async () => {
    for (const pages of [['../outside'], ['intro', '...', '...']]) {
      const contentPath = await createMetadataFixture({
        foo: {pages},
      });

      try {
        await expect(
          loadSidebars(undefined, {
            ...params,
            docs: createMetadataDocs(),
            version: {
              ...params.version,
              contentPath,
              contentPathLocalized: contentPath,
            } as VersionMetadata,
          }),
        ).rejects.toThrow(
          pages.includes('...') ? /may only appear once/ : /Invalid page entry/,
        );
      } finally {
        await removeMetadataFixture(contentPath);
      }
    }
  });

  it('does not load directory metadata for an explicit sidebarPath', async () => {
    const contentPath = await mkdtemp(
      path.join(tmpdir(), 'kumodocs-sidebar-explicit-'),
    );

    try {
      await writeFile(
        path.join(contentPath, 'meta.json'),
        '{ invalid json',
        'utf-8',
      );

      const sidebarPath = path.join(contentPath, 'sidebars.json');
      await writeFile(
        sidebarPath,
        JSON.stringify({
          defaultSidebar: [{type: 'doc', id: 'bar'}],
        }),
        'utf-8',
      );

      const result = await loadSidebars(sidebarPath, {
        ...params,
        version: {
          ...params.version,
          contentPath,
          contentPathLocalized: contentPath,
        } as VersionMetadata,
      });

      expect(result.defaultSidebar).toEqual([{type: 'doc', id: 'bar'}]);
    } finally {
      await rm(contentPath, {recursive: true, force: true});
    }
  });
});
