/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

// Generates the default template from current source and validates structure
// plus HTML/Raw build artifacts. See requirements/release-0.7.0.mdx section 18.

import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathExists, readJSON} from '@kumodocs/fs';
import {loadSite} from '../../packages/kumodocs/lib/server/site.js';
import {validateDirectoryMetadata} from '../../packages/kumodocs-plugin-content-docs/lib/sidebars/validation.js';
import type {LoadedContent} from '@kumodocs/plugin-content-docs';
import type {GlobalPluginData} from '@kumodocs/plugin-content-docs/client';

const RootDir = path.resolve(import.meta.dirname, '../..');
const GeneratedDir = path.join(RootDir, 'test-website-in-workspace');
const ReportPath = path.join(GeneratedDir, 'verification-report.json');
const CreateCli = path.join(RootDir, 'packages/create-kumodocs/bin/index.js');
const KumodocsCli = path.join(RootDir, 'packages/kumodocs/bin/kumodocs.mjs');

const RequiredRoots = ['summary', 'application', 'api', 'guides'] as const;

type CheckResult = {
  name: string;
  ok: boolean;
  target?: string;
  message?: string;
};

type VerificationReport = {
  generatedDir: string;
  passed: boolean;
  checks: CheckResult[];
};

await main();

async function main(): Promise<void> {
  const checks: CheckResult[] = [];

  await generateProject();
  await installGeneratedProject();
  checks.push(...(await validateStructure()));
  await buildProject();
  checks.push(...(await validateBuildArtifacts()));

  const report: VerificationReport = {
    generatedDir: GeneratedDir,
    passed: checks.every((check) => check.ok),
    checks,
  };
  await fs.writeFile(ReportPath, `${JSON.stringify(report, null, 2)}\n`);

  const failed = checks.filter((check) => !check.ok);
  if (failed.length > 0) {
    for (const check of failed) {
      console.error(
        `FAIL ${check.name}${check.target ? ` (${check.target})` : ''}: ${
          check.message ?? 'failed'
        }`,
      );
    }
    process.exitCode = 1;
    return;
  }

  console.log(`Verified generated template at ${GeneratedDir}`);
}

async function generateProject(): Promise<void> {
  await fs.rm(GeneratedDir, {recursive: true, force: true});
  await run(process.execPath, [
    CreateCli,
    'test-website-in-workspace',
    'classic',
    RootDir,
    '--javascript',
    '--skip-install',
  ]);
}

async function installGeneratedProject(): Promise<void> {
  await fs.rm(path.join(GeneratedDir, 'node_modules'), {
    recursive: true,
    force: true,
  });
  await run('pnpm', ['install'], {cwd: RootDir});
}

async function validateStructure(): Promise<CheckResult[]> {
  const checks: CheckResult[] = [];

  checks.push(
    await expectPath('required-config', 'kumodocs.config.js'),
    await expectMissing('no-sidebars-js', 'sidebars.js'),
    await expectMissing('no-sidebars-ts', 'sidebars.ts'),
    await expectMissing('no-static-agents', 'static/AGENTS.md'),
    await expectMissing('no-agent-md', 'AGENT.md'),
    await expectMissing('no-agents-md', 'AGENTS.md'),
    await expectPath(
      'nested-installation-meta',
      'docs/application/installation/meta.json',
    ),
    await expectPath(
      'nested-internal-meta',
      'docs/application/internal/meta.json',
    ),
    await expectPath('raw-files-source', 'docs/application/schema.json'),
    await expectPath(
      'document-autoinclude-example',
      'docs/application/notes.mdx',
    ),
  );

  for (const root of RequiredRoots) {
    checks.push(
      await expectPath(`root-meta-${root}`, `docs/${root}/meta.json`),
    );
    checks.push(
      await expectAnyPath(`root-index-${root}`, [
        `docs/${root}/index.mdx`,
        `docs/${root}/index.md`,
      ]),
    );
    checks.push(await validateRootMetadata(root));
  }

  checks.push(await validateGeneratedConfig());
  checks.push(...(await validateNoAgentInstructionFiles()));
  return checks;
}

async function validateRootMetadata(root: string): Promise<CheckResult> {
  const relativePath = `docs/${root}/meta.json`;
  try {
    const metadata = validateDirectoryMetadata(
      await readJSON(path.join(GeneratedDir, relativePath)),
    );
    if (!metadata.name || !metadata.baseUrl) {
      return fail(
        `root-schema-${root}`,
        relativePath,
        'Root meta.json must declare name and baseUrl.',
      );
    }
    return pass(`root-schema-${root}`, relativePath);
  } catch (error) {
    return fail(
      `root-schema-${root}`,
      relativePath,
      error instanceof Error ? error.message : String(error),
    );
  }
}

async function validateGeneratedConfig(): Promise<CheckResult> {
  const configPath = path.join(GeneratedDir, 'kumodocs.config.js');
  const source = await fs.readFile(configPath, 'utf8');
  if (source.includes('sidebarPath') || source.includes('docSidebar')) {
    return fail(
      'config-no-sidebar',
      'kumodocs.config.js',
      'Default config must not set sidebarPath or a docSidebar Navbar item.',
    );
  }
  if (
    !source.includes("label: 'Blog'") ||
    !source.includes("label: 'GitHub'")
  ) {
    return fail(
      'config-site-navbar',
      'kumodocs.config.js',
      'Default config must keep Blog and GitHub as site-level Navbar items.',
    );
  }
  return pass('config-no-sidebar', 'kumodocs.config.js');
}

async function validateNoAgentInstructionFiles(): Promise<CheckResult[]> {
  const matches = await findFiles(GeneratedDir, (filePath) => {
    const base = path.basename(filePath);
    return base === 'AGENT.md' || base === 'AGENTS.md';
  });
  if (matches.length === 0) {
    return [pass('no-default-agent-files')];
  }
  return matches.map((filePath) =>
    fail(
      'no-default-agent-files',
      path.relative(GeneratedDir, filePath),
      'Default template must not include AGENT.md or AGENTS.md.',
    ),
  );
}

async function buildProject(): Promise<void> {
  await run(process.execPath, [
    KumodocsCli,
    'build',
    GeneratedDir,
    '--out-dir',
    path.join(GeneratedDir, 'build'),
  ]);
}

async function validateBuildArtifacts(): Promise<CheckResult[]> {
  const site = await loadSite({siteDir: GeneratedDir});
  const docsPlugin = site.props.plugins.find(
    (plugin) => plugin.name === 'kumodocs-plugin-content-docs',
  );
  if (!docsPlugin?.content) {
    return [
      fail(
        'docs-plugin-content',
        'kumodocs-plugin-content-docs',
        'Docs plugin content was not loaded.',
      ),
    ];
  }

  const content = docsPlugin.content as LoadedContent;
  const version = content.loadedVersions[0];
  if (!version) {
    return [fail('docs-version', 'current', 'No docs version was loaded.')];
  }

  const checks: CheckResult[] = [];
  const outDir = path.join(GeneratedDir, 'build');

  if (version.registry.mode !== 'multi-root') {
    checks.push(
      fail(
        'registry-mode',
        version.registry.mode,
        'Generated project must use multi-root discovery.',
      ),
    );
  } else {
    checks.push(pass('registry-mode', 'multi-root'));
  }

  for (const root of RequiredRoots) {
    const registered = version.registry.roots.find((item) => item.id === root);
    checks.push(
      registered
        ? pass(`registry-root-${root}`, root)
        : fail(`registry-root-${root}`, root, 'Root was not discovered.'),
    );
  }

  for (const document of version.registry.documents) {
    checks.push(
      ...(await validateDocumentArtifacts({
        outDir,
        htmlOutputPath: document.htmlOutputPath,
        rawOutputPath: document.rawOutputPath,
        sourcePath: path.join(
          GeneratedDir,
          toSiteRelativePath(document.source),
        ),
        htmlUrl: document.htmlUrl,
        rawUrl: document.rawUrl,
      })),
    );
  }

  for (const rawFile of version.registry.rawFiles) {
    checks.push(
      await validateCopiedFile({
        name: `raw-file-${rawFile.publicUrl}`,
        sourcePath: rawFile.sourcePath,
        outputPath: path.join(outDir, rawFile.outputPath),
        target: rawFile.publicUrl,
      }),
    );
  }

  const globalData = docsPlugin.globalData as GlobalPluginData | undefined;
  const navbarIds = (globalData?.navbarRoots ?? []).map((root) => root.id);
  checks.push(
    navbarIds.includes('guides')
      ? fail(
          'navbar-guides-excluded',
          'guides',
          'Root autoInclude: false must omit Guides from the Navbar.',
        )
      : pass('navbar-guides-excluded', navbarIds.join(',')),
  );
  for (const root of ['summary', 'application', 'api']) {
    checks.push(
      navbarIds.includes(root)
        ? pass(`navbar-root-${root}`, root)
        : fail(
            `navbar-root-${root}`,
            root,
            'Included root is missing from generated Navbar data.',
          ),
    );
  }

  const applicationSidebar = version.sidebars.application ?? [];
  const sidebarDocIds = collectSidebarDocIds(applicationSidebar);
  checks.push(
    sidebarDocIds.includes('application/notes')
      ? fail(
          'sidebar-notes-excluded',
          'application/notes',
          'Document autoInclude: false must omit notes from the Sidebar.',
        )
      : pass('sidebar-notes-excluded', 'application/notes'),
  );
  checks.push(
    sidebarDocIds.includes('application/internal/index')
      ? fail(
          'sidebar-internal-excluded',
          'application/internal/index',
          'Directory autoInclude: false must omit internal docs from the Sidebar.',
        )
      : pass('sidebar-internal-excluded', 'application/internal/index'),
  );

  checks.push(
    await expectBuildPath(
      'html-excluded-notes',
      'build/application/notes/index.html',
    ),
    await expectBuildPath('raw-excluded-notes', 'build/application/notes.mdx'),
    await expectBuildPath(
      'html-excluded-internal',
      'build/application/internal/index.html',
    ),
    await expectBuildPath(
      'raw-excluded-internal',
      'build/application/internal/index.md',
    ),
    await expectBuildPath('html-guides', 'build/guides/index.html'),
    await expectBuildPath('raw-guides', 'build/guides/index.md'),
    await expectBuildPath('raw-schema', 'build/application/schema.json'),
    await expectMissingBuildPath('no-build-agents', 'build/AGENTS.md'),
  );

  return checks;
}

async function validateDocumentArtifacts({
  outDir,
  htmlOutputPath,
  rawOutputPath,
  sourcePath,
  htmlUrl,
  rawUrl,
}: {
  outDir: string;
  htmlOutputPath: string;
  rawOutputPath: string;
  sourcePath: string;
  htmlUrl: string;
  rawUrl: string;
}): Promise<CheckResult[]> {
  const htmlPath = path.join(outDir, htmlOutputPath);
  const rawPath = path.join(outDir, rawOutputPath);
  const checks: CheckResult[] = [];

  checks.push(
    (await pathExists(htmlPath))
      ? pass(`html-${htmlUrl}`, htmlOutputPath)
      : fail(`html-${htmlUrl}`, htmlOutputPath, 'HTML artifact is missing.'),
  );

  checks.push(
    await validateCopiedFile({
      name: `raw-${rawUrl}`,
      sourcePath,
      outputPath: rawPath,
      target: rawOutputPath,
    }),
  );
  return checks;
}

async function validateCopiedFile({
  name,
  sourcePath,
  outputPath,
  target,
}: {
  name: string;
  sourcePath: string;
  outputPath: string;
  target: string;
}): Promise<CheckResult> {
  if (!(await pathExists(outputPath))) {
    return fail(name, target, 'Raw artifact is missing.');
  }
  const [source, output] = await Promise.all([
    fs.readFile(sourcePath),
    fs.readFile(outputPath),
  ]);
  if (!source.equals(output)) {
    return fail(
      name,
      target,
      'Raw artifact does not match the original source.',
    );
  }
  return pass(name, target);
}

function collectSidebarDocIds(
  items: {type: string; id?: string; items?: unknown[]}[],
): string[] {
  return items.flatMap((item) => {
    if ((item.type === 'doc' || item.type === 'ref') && item.id) {
      return [item.id];
    }
    if (item.type === 'category' && item.items) {
      return collectSidebarDocIds(
        item.items as {type: string; id?: string; items?: unknown[]}[],
      );
    }
    return [];
  });
}

async function expectPath(
  name: string,
  relativePath: string,
): Promise<CheckResult> {
  return (await pathExists(path.join(GeneratedDir, relativePath)))
    ? pass(name, relativePath)
    : fail(name, relativePath, 'Required path is missing.');
}

async function expectAnyPath(
  name: string,
  relativePaths: string[],
): Promise<CheckResult> {
  for (const relativePath of relativePaths) {
    if (await pathExists(path.join(GeneratedDir, relativePath))) {
      return pass(name, relativePath);
    }
  }
  return fail(name, relativePaths.join(' | '), 'Required path is missing.');
}

async function expectMissing(
  name: string,
  relativePath: string,
): Promise<CheckResult> {
  return (await pathExists(path.join(GeneratedDir, relativePath)))
    ? fail(name, relativePath, 'Unexpected path exists.')
    : pass(name, relativePath);
}

async function expectBuildPath(
  name: string,
  relativePath: string,
): Promise<CheckResult> {
  return expectPath(name, relativePath);
}

async function expectMissingBuildPath(
  name: string,
  relativePath: string,
): Promise<CheckResult> {
  return expectMissing(name, relativePath);
}

async function findFiles(
  directory: string,
  predicate: (filePath: string) => boolean,
): Promise<string[]> {
  const entries = await fs.readdir(directory, {withFileTypes: true});
  const matches: string[] = [];
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name === 'build') {
      continue;
    }
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      matches.push(...(await findFiles(entryPath, predicate)));
      continue;
    }
    if (predicate(entryPath)) {
      matches.push(entryPath);
    }
  }
  return matches;
}

async function run(
  command: string,
  args: string[],
  options: {cwd?: string} = {},
): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, {stdio: 'inherit', cwd: options.cwd});
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(
        new Error(`${command} ${args.join(' ')} failed with exit code ${code}`),
      );
    });
  });
}

function toSiteRelativePath(filePath: string): string {
  if (filePath.startsWith('@site/')) {
    return filePath.slice('@site/'.length);
  }
  throw new Error(`Expected a site-aliased path, received "${filePath}".`);
}

function pass(name: string, target?: string): CheckResult {
  return {name, ok: true, target};
}

function fail(name: string, target: string, message: string): CheckResult {
  return {name, ok: false, target, message};
}
