/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {describe, expect, it, vi} from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {DEFAULT_PLUGIN_ID} from '@kumodocs/utils';
import {outputFile} from '@kumodocs/fs';
import cliDocs from '../cli';
import {
  getVersionDocsDirPath,
  getVersionsFilePath,
  getVersionSidebarsPath,
} from '../versions/files';
import type {PluginOptions} from '@kumodocs/plugin-content-docs';
import type {LoadContext} from '@kumodocs/types';

const {cliDocsVersionCommand} = cliDocs;

const fixtureDir = path.join(__dirname, '__fixtures__');

describe('docsVersion', () => {
  const simpleSiteDir = path.join(fixtureDir, 'simple-site');
  const versionedSiteDir = path.join(fixtureDir, 'versioned-site');
  const customI18nSiteDir = path.join(fixtureDir, 'site-with-custom-i18n-path');

  const DEFAULT_OPTIONS = {
    id: 'default',
    path: 'docs',
    sidebarPath: '',
    sidebarCollapsed: true,
    sidebarCollapsible: true,
  } as PluginOptions;

  describe('error cases', () => {
    it('no version tag provided', async () => {
      await expect(() =>
        cliDocsVersionCommand(null, DEFAULT_OPTIONS, {
          siteDir: simpleSiteDir,
        } as LoadContext),
      ).rejects.toThrowErrorMatchingInlineSnapshot(
        `[Error: Versions should be strings. Found type "object" for version null.]`,
      );
      await expect(() =>
        cliDocsVersionCommand(undefined, DEFAULT_OPTIONS, {
          siteDir: simpleSiteDir,
        } as LoadContext),
      ).rejects.toThrowErrorMatchingInlineSnapshot(
        `[Error: Versions should be strings. Found type "undefined" for version undefined.]`,
      );
      await expect(() =>
        cliDocsVersionCommand('', DEFAULT_OPTIONS, {
          siteDir: simpleSiteDir,
        } as LoadContext),
      ).rejects.toThrowErrorMatchingInlineSnapshot(
        `[Error: Invalid version name "": version name must contain at least one non-whitespace character.]`,
      );
    });

    it('version tag should not have slash', async () => {
      await expect(() =>
        cliDocsVersionCommand('foo/bar', DEFAULT_OPTIONS, {
          siteDir: simpleSiteDir,
        } as LoadContext),
      ).rejects.toThrow(
        'Invalid version name "foo/bar": version name should not include slash (/) or backslash (\\).',
      );
      await expect(() =>
        cliDocsVersionCommand('foo\\bar', DEFAULT_OPTIONS, {
          siteDir: simpleSiteDir,
        } as LoadContext),
      ).rejects.toThrow(
        'Invalid version name "foo\\bar": version name should not include slash (/) or backslash (\\).',
      );
    });

    it('version tag should not be too long', async () => {
      await expect(() =>
        cliDocsVersionCommand('a'.repeat(255), DEFAULT_OPTIONS, {
          siteDir: simpleSiteDir,
        } as LoadContext),
      ).rejects.toThrowErrorMatchingInlineSnapshot(
        `[Error: Invalid version name "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa": version name cannot be longer than 32 characters.]`,
      );
    });

    it('version tag should not be a dot or two dots', async () => {
      await expect(() =>
        cliDocsVersionCommand('..', DEFAULT_OPTIONS, {
          siteDir: simpleSiteDir,
        } as LoadContext),
      ).rejects.toThrowErrorMatchingInlineSnapshot(
        `[Error: Invalid version name "..": version name should not be "." or "..".]`,
      );
      await expect(() =>
        cliDocsVersionCommand('.', DEFAULT_OPTIONS, {
          siteDir: simpleSiteDir,
        } as LoadContext),
      ).rejects.toThrowErrorMatchingInlineSnapshot(
        `[Error: Invalid version name ".": version name should not be "." or "..".]`,
      );
    });

    it('version tag should be a valid pathname', async () => {
      await expect(() =>
        cliDocsVersionCommand('<foo|bar>', DEFAULT_OPTIONS, {
          siteDir: simpleSiteDir,
        } as LoadContext),
      ).rejects.toThrowErrorMatchingInlineSnapshot(
        `[Error: Invalid version name "<foo|bar>": version name should be a valid file path.]`,
      );
      await expect(() =>
        cliDocsVersionCommand('foo\x00bar', DEFAULT_OPTIONS, {
          siteDir: simpleSiteDir,
        } as LoadContext),
      ).rejects.toThrow(
        'Invalid version name "foo\x00bar": version name should be a valid file path.',
      );
      await expect(() =>
        cliDocsVersionCommand('foo:bar', DEFAULT_OPTIONS, {
          siteDir: simpleSiteDir,
        } as LoadContext),
      ).rejects.toThrowErrorMatchingInlineSnapshot(
        `[Error: Invalid version name "foo:bar": version name should be a valid file path.]`,
      );
    });

    it('version tag already exist', async () => {
      await expect(() =>
        cliDocsVersionCommand('1.0.0', DEFAULT_OPTIONS, {
          siteDir: versionedSiteDir,
        } as LoadContext),
      ).rejects.toThrowErrorMatchingInlineSnapshot(
        `[Error: [docs]: this version already exists! Use a version tag that does not already exist.]`,
      );
    });

    it('no docs file to version', async () => {
      const emptySiteDir = path.join(fixtureDir, 'empty-site');
      await expect(() =>
        cliDocsVersionCommand('1.0.0', DEFAULT_OPTIONS, {
          siteDir: emptySiteDir,
          i18n: {
            locales: ['en', 'zh-Hans'],
            defaultLocale: 'en',
            currentLocale: 'en',
            path: 'i18n',
            localeConfigs: {
              en: {path: 'en', translate: true},
              'zh-Hans': {path: 'zh-Hans', translate: true},
            },
          },
        } as unknown as LoadContext),
      ).rejects.toThrowErrorMatchingInlineSnapshot(
        `[Error: [docs]: no docs found in "<PROJECT_ROOT>/packages/docusaurus-plugin-content-docs/src/__tests__/__fixtures__/empty-site/docs".]`,
      );
    });
  });

  describe('success cases', () => {
    it('first time versioning', async () => {
      using logMock = vi.spyOn(console, 'log');
      using copyMock = vi.spyOn(fs, 'cp').mockResolvedValue();

      let versionedSidebar!: unknown;
      let versionedSidebarPath!: string;
      let versionsPath!: string;
      let versions!: unknown;

      // Don't create directories in the fixtures
      using _mkdirMock = vi.spyOn(fs, 'mkdir').mockResolvedValue(undefined);
      using writeMock = vi.spyOn(fs, 'writeFile');
      writeMock.mockImplementationOnce(async (filepath, content) => {
        versionedSidebarPath = filepath as string;
        versionedSidebar = JSON.parse(content as string);
      });
      writeMock.mockImplementationOnce(async (filepath, content) => {
        versionsPath = filepath as string;
        versions = JSON.parse(content as string);
      });

      const options = {
        ...DEFAULT_OPTIONS,
        sidebarPath: path.join(simpleSiteDir, 'sidebars.json'),
      };
      await cliDocsVersionCommand('1.0.0', options, {
        siteDir: simpleSiteDir,
        i18n: {
          locales: ['en', 'zh-Hans'],
          defaultLocale: 'en',
          currentLocale: 'en',
          path: 'i18n',
          localeConfigs: {
            en: {path: 'en', translate: true},
            'zh-Hans': {path: 'zh-Hans', translate: true},
          },
        },
      } as unknown as LoadContext);
      expect(copyMock).toHaveBeenCalledTimes(3);
      expect(copyMock).toHaveBeenCalledWith(
        path.join(simpleSiteDir, options.path),
        getVersionDocsDirPath(simpleSiteDir, DEFAULT_PLUGIN_ID, '1.0.0'),
        {recursive: true, verbatimSymlinks: true},
      );
      expect(copyMock).toHaveBeenCalledWith(
        path.join(
          simpleSiteDir,
          'i18n/zh-Hans/docusaurus-plugin-content-docs/current',
        ),
        path.join(
          simpleSiteDir,
          'i18n/zh-Hans/docusaurus-plugin-content-docs/version-1.0.0',
        ),
        {recursive: true, verbatimSymlinks: true},
      );
      expect(copyMock).toHaveBeenCalledWith(
        path.join(
          simpleSiteDir,
          'i18n/zh-Hans/docusaurus-plugin-content-docs/current.json',
        ),
        path.join(
          simpleSiteDir,
          'i18n/zh-Hans/docusaurus-plugin-content-docs/version-1.0.0.json',
        ),
        {verbatimSymlinks: true},
      );
      expect(versionedSidebar).toMatchSnapshot();
      expect(versionedSidebarPath).toEqual(
        getVersionSidebarsPath(simpleSiteDir, DEFAULT_PLUGIN_ID, '1.0.0'),
      );
      expect(versionsPath).toEqual(
        getVersionsFilePath(simpleSiteDir, DEFAULT_PLUGIN_ID),
      );
      expect(versions).toEqual(['1.0.0']);
      expect(logMock).toHaveBeenCalledWith(
        expect.stringMatching(
          /.*\[SUCCESS\].*\[docs\].*: version .*1\.0\.0.* created!.*/,
        ),
      );
    });

    it('works with custom i18n paths', async () => {
      using logMock = vi.spyOn(console, 'log').mockImplementation(() => {});
      using copyMock = vi.spyOn(fs, 'cp').mockResolvedValue();

      let versionedSidebar!: unknown;
      let versionedSidebarPath!: string;
      let versionsPath!: string;
      let versions!: unknown;

      // Don't create directories in the fixtures
      using _mkdirMock = vi.spyOn(fs, 'mkdir').mockResolvedValue(undefined);
      using writeMock = vi.spyOn(fs, 'writeFile');
      writeMock.mockImplementationOnce(async (filepath, content) => {
        versionedSidebarPath = filepath as string;
        versionedSidebar = JSON.parse(content as string);
      });
      writeMock.mockImplementationOnce(async (filepath, content) => {
        versionsPath = filepath as string;
        versions = JSON.parse(content as string);
      });

      const options = {
        ...DEFAULT_OPTIONS,
        sidebarPath: path.join(customI18nSiteDir, 'sidebars.json'),
      };
      await cliDocsVersionCommand('1.0.0', options, {
        siteDir: customI18nSiteDir,
        i18n: {
          locales: ['en', 'zh-Hans'],
          defaultLocale: 'en',
          path: 'i18n-custom',
          localeConfigs: {
            en: {path: 'en-custom'},
            'zh-Hans': {path: 'zh-Hans-custom'},
          },
        },
      } as unknown as LoadContext);
      expect(copyMock).toHaveBeenCalledWith(
        path.join(customI18nSiteDir, options.path),
        getVersionDocsDirPath(customI18nSiteDir, DEFAULT_PLUGIN_ID, '1.0.0'),
        {recursive: true, verbatimSymlinks: true},
      );
      expect(copyMock).toHaveBeenCalledWith(
        path.join(
          customI18nSiteDir,
          'i18n-custom/zh-Hans-custom/docusaurus-plugin-content-docs/current',
        ),
        path.join(
          customI18nSiteDir,
          'i18n-custom/zh-Hans-custom/docusaurus-plugin-content-docs/version-1.0.0',
        ),
        {recursive: true, verbatimSymlinks: true},
      );
      expect(versionedSidebar).toMatchSnapshot();
      expect(versionedSidebarPath).toEqual(
        getVersionSidebarsPath(customI18nSiteDir, DEFAULT_PLUGIN_ID, '1.0.0'),
      );
      expect(versionsPath).toEqual(
        getVersionsFilePath(customI18nSiteDir, DEFAULT_PLUGIN_ID),
      );
      expect(versions).toEqual(['1.0.0']);
      expect(logMock).toHaveBeenCalledWith(
        expect.stringMatching(
          /.*\[SUCCESS\].*\[docs\].*: version .*1\.0\.0.* created!.*/,
        ),
      );

      copyMock.mockRestore();
      writeMock.mockRestore();
      logMock.mockRestore();
    });

    it('not the first time versioning', async () => {
      using logMock = vi.spyOn(console, 'log').mockImplementation(() => {});
      using warnMock = vi.spyOn(console, 'warn').mockImplementation(() => {});
      using copyMock = vi.spyOn(fs, 'cp').mockResolvedValue();

      let versionedSidebar!: unknown;
      let versionedSidebarPath!: string;
      let versionsPath!: string;
      let versions!: unknown;

      // Don't create directories in the fixtures
      using _mkdirMock = vi.spyOn(fs, 'mkdir').mockResolvedValue(undefined);
      using writeMock = vi.spyOn(fs, 'writeFile');
      writeMock.mockImplementationOnce(async (filepath, content) => {
        versionedSidebarPath = filepath as string;
        versionedSidebar = JSON.parse(content as string);
      });
      writeMock.mockImplementationOnce(async (filepath, content) => {
        versionsPath = filepath as string;
        versions = JSON.parse(content as string);
      });

      const options = {
        ...DEFAULT_OPTIONS,
        sidebarPath: path.join(versionedSiteDir, 'sidebars.json'),
      };
      await cliDocsVersionCommand('2.0.0', options, {
        siteDir: versionedSiteDir,
        i18n: {
          locales: ['en', 'zh-Hans'],
          defaultLocale: 'en',
          currentLocale: 'en',
          path: 'i18n',
          localeConfigs: {
            en: {path: 'en', translate: true},
            'zh-Hans': {path: 'zh-Hans', translate: true},
          },
        },
      } as unknown as LoadContext);
      expect(copyMock).toHaveBeenCalledWith(
        path.join(versionedSiteDir, options.path),
        getVersionDocsDirPath(versionedSiteDir, DEFAULT_PLUGIN_ID, '2.0.0'),
        {recursive: true, verbatimSymlinks: true},
      );
      expect(versionedSidebar).toMatchSnapshot();
      expect(versionedSidebarPath).toEqual(
        getVersionSidebarsPath(versionedSiteDir, DEFAULT_PLUGIN_ID, '2.0.0'),
      );
      expect(versionsPath).toEqual(
        getVersionsFilePath(versionedSiteDir, DEFAULT_PLUGIN_ID),
      );
      expect(versions).toEqual(['2.0.0', '1.0.1', '1.0.0', 'withSlugs']);
      expect(logMock).toHaveBeenCalledWith(
        expect.stringMatching(
          /.*\[SUCCESS\].*\[docs\].*: version .*2\.0\.0.* created!.*/,
        ),
      );
      expect(warnMock.mock.calls[0]![0]).toMatchInlineSnapshot(
        `"[WARNING] [docs]: no docs found in "<PROJECT_ROOT>/packages/docusaurus-plugin-content-docs/src/__tests__/__fixtures__/versioned-site/i18n/zh-Hans/docusaurus-plugin-content-docs/current". Skipping."`,
      );
    });

    it('second docs instance versioning', async () => {
      using logMock = vi.spyOn(console, 'log').mockImplementation(() => {});

      using copyMock = vi.spyOn(fs, 'cp').mockResolvedValue();

      const pluginId = 'community';
      let versionedSidebar!: unknown;
      let versionedSidebarPath!: string;
      let versionsPath!: string;
      let versions!: unknown;

      // Don't create directories in the fixtures
      using _mkdirMock = vi.spyOn(fs, 'mkdir').mockResolvedValue(undefined);
      using writeMock = vi.spyOn(fs, 'writeFile');
      writeMock.mockImplementationOnce(async (filepath, content) => {
        versionedSidebarPath = filepath as string;
        versionedSidebar = JSON.parse(content as string);
      });
      writeMock.mockImplementationOnce(async (filepath, content) => {
        versionsPath = filepath as string;
        versions = JSON.parse(content as string);
      });

      const options = {
        ...DEFAULT_OPTIONS,
        id: pluginId,
        path: 'community',
        sidebarPath: path.join(versionedSiteDir, 'community_sidebars.json'),
      };
      await cliDocsVersionCommand('2.0.0', options, {
        siteDir: versionedSiteDir,
        i18n: {
          locales: ['en', 'fr'],
          defaultLocale: 'en',
          currentLocale: 'en',
          path: 'i18n',
          localeConfigs: {
            en: {path: 'en', translate: true},
            fr: {path: 'fr', translate: true},
          },
        },
      } as unknown as LoadContext);
      expect(copyMock).toHaveBeenCalledWith(
        path.join(versionedSiteDir, options.path),
        getVersionDocsDirPath(versionedSiteDir, pluginId, '2.0.0'),
        {recursive: true, verbatimSymlinks: true},
      );
      expect(copyMock).toHaveBeenCalledWith(
        path.join(
          versionedSiteDir,
          'i18n/fr/docusaurus-plugin-content-docs-community/current',
        ),
        path.join(
          versionedSiteDir,
          'i18n/fr/docusaurus-plugin-content-docs-community/version-2.0.0',
        ),
        {recursive: true, verbatimSymlinks: true},
      );
      expect(versionedSidebar).toMatchSnapshot();
      expect(versionedSidebarPath).toEqual(
        getVersionSidebarsPath(versionedSiteDir, pluginId, '2.0.0'),
      );
      expect(versionsPath).toEqual(
        getVersionsFilePath(versionedSiteDir, pluginId),
      );
      expect(versions).toEqual(['2.0.0', '1.0.0']);
      expect(logMock).toHaveBeenCalledWith(
        expect.stringMatching(
          /.*\[SUCCESS\].*\[community\].*: version .*2.0.0.* created!.*/,
        ),
      );
    });

    describe('with real file system', () => {
      async function createTmpSiteDir() {
        return fs.mkdtempDisposable(
          path.join(
            await fs.realpath(tmpdir()),
            'docusaurus-test-docsVersion-',
          ),
        );
      }

      it('copies docs and translations to the new version', async () => {
        using logMock = vi.spyOn(console, 'log').mockImplementation(() => {});
        await using siteDirTmp = await createTmpSiteDir();
        const siteDir = siteDirTmp.path;
        const sitePath = (filePath: string) => path.join(siteDir, filePath);
        const readSiteFile = (filePath: string) =>
          fs.readFile(sitePath(filePath), 'utf8');

        await outputFile(sitePath('docs/intro.md'), '# Intro');
        await outputFile(sitePath('docs/nested/deep/doc.md'), '# Deep');
        await outputFile(sitePath('sidebars.json'), '{"docs": ["intro"]}');
        const frDir = 'i18n/fr/docusaurus-plugin-content-docs';
        await outputFile(sitePath(`${frDir}/current/intro.md`), '# Intro FR');
        await outputFile(sitePath(`${frDir}/current.json`), '{"a": "b"}');

        await cliDocsVersionCommand(
          '1.0.0',
          {...DEFAULT_OPTIONS, sidebarPath: sitePath('sidebars.json')},
          {
            siteDir,
            i18n: {
              locales: ['en', 'fr'],
              defaultLocale: 'en',
              path: 'i18n',
              localeConfigs: {en: {path: 'en'}, fr: {path: 'fr'}},
            },
          } as unknown as LoadContext,
        );

        await expect(
          readSiteFile('versioned_docs/version-1.0.0/intro.md'),
        ).resolves.toBe('# Intro');
        await expect(
          readSiteFile('versioned_docs/version-1.0.0/nested/deep/doc.md'),
        ).resolves.toBe('# Deep');
        await expect(
          readSiteFile(`${frDir}/version-1.0.0/intro.md`),
        ).resolves.toBe('# Intro FR');
        await expect(readSiteFile(`${frDir}/version-1.0.0.json`)).resolves.toBe(
          '{"a": "b"}',
        );
        await expect(
          readSiteFile('versioned_sidebars/version-1.0.0-sidebars.json'),
        ).resolves.toBe('{\n  "docs": [\n    "intro"\n  ]\n}\n');
        await expect(readSiteFile('versions.json')).resolves.toBe(
          '[\n  "1.0.0"\n]\n',
        );
        // Source files are left untouched
        await expect(readSiteFile('docs/intro.md')).resolves.toBe('# Intro');
        await expect(readSiteFile(`${frDir}/current.json`)).resolves.toBe(
          '{"a": "b"}',
        );
        expect(logMock).toHaveBeenCalledWith(
          expect.stringMatching(
            /.*\[SUCCESS\].*: version .*1\.0\.0.* created!/,
          ),
        );
      });

      // Creating symlinks on Windows requires extra privileges
      it.skipIf(process.platform === 'win32')(
        'keeps relative symlinks relative',
        async () => {
          using _logMock = vi
            .spyOn(console, 'log')
            .mockImplementation(() => {});
          await using siteDirTmp = await createTmpSiteDir();
          const siteDir = siteDirTmp.path;
          await outputFile(path.join(siteDir, 'docs/intro.md'), '# Intro');
          await fs.symlink('intro.md', path.join(siteDir, 'docs/link.md'));

          await cliDocsVersionCommand(
            '1.0.0',
            {...DEFAULT_OPTIONS, sidebarPath: false},
            {
              siteDir,
              i18n: {
                locales: ['en'],
                defaultLocale: 'en',
                path: 'i18n',
                localeConfigs: {en: {path: 'en'}},
              },
            } as unknown as LoadContext,
          );

          const versionedLinkPath = path.join(
            siteDir,
            'versioned_docs/version-1.0.0/link.md',
          );
          await expect(fs.readlink(versionedLinkPath)).resolves.toBe(
            'intro.md',
          );
          await expect(fs.readFile(versionedLinkPath, 'utf8')).resolves.toBe(
            '# Intro',
          );
        },
      );
    });
  });
});
