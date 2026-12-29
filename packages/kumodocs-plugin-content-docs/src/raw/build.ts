/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import path from 'node:path';
import {fs, pathExists} from '@kumodocs/fs';
import {getPublishableRawEntries} from '../registry/rawFiles';
import type {LoadedContent} from '@kumodocs/plugin-content-docs';

type RawBuildManifest = {
  outDir: string;
  outputPaths: string[];
};

export async function writeRawBuildArtifacts({
  outDir,
  content,
  siteDir,
  includeDrafts,
  manifestPath,
}: {
  outDir: string;
  content: LoadedContent;
  siteDir: string;
  includeDrafts: boolean;
  manifestPath: string;
}): Promise<void> {
  const entries = content.loadedVersions.flatMap((version) =>
    getPublishableRawEntries({
      registry: version.registry,
      includeDrafts,
      siteDir,
    }),
  );
  const previousOutputs = await readRawManifest({manifestPath, outDir});
  const nextOutputs = entries.map((entry) => entry.outputPath);

  await removeStaleRawArtifacts({
    outDir,
    previousOutputs,
    nextOutputs,
  });

  for (const entry of entries) {
    await writeRawArtifact({outDir, entry, previousOutputs});
  }

  await writeRawManifest({manifestPath, outDir, outputPaths: nextOutputs});
}

async function writeRawArtifact({
  outDir,
  entry,
  previousOutputs,
}: {
  outDir: string;
  entry: {publicUrl: string; outputPath: string; sourcePath: string};
  previousOutputs: string[];
}): Promise<void> {
  const destinationPath = resolveOutputPath(outDir, entry.outputPath);
  await assertSafeRawDestination({
    destinationPath,
    outputPath: entry.outputPath,
    previousOutputs,
  });
  await fs.mkdir(path.dirname(destinationPath), {recursive: true});
  await fs.cp(entry.sourcePath, destinationPath);
}

async function assertSafeRawDestination({
  destinationPath,
  outputPath,
  previousOutputs,
}: {
  destinationPath: string;
  outputPath: string;
  previousOutputs: string[];
}): Promise<void> {
  if (outputPath.endsWith('.html')) {
    throw new Error(
      `Raw output path "${outputPath}" would overwrite an HTML build artifact.`,
    );
  }
  if (!(await pathExists(destinationPath))) {
    return;
  }
  if (previousOutputs.includes(outputPath)) {
    return;
  }
  throw new Error(
    `Raw output path "${outputPath}" already exists and is not a previous Raw artifact.`,
  );
}

async function removeStaleRawArtifacts({
  outDir,
  previousOutputs,
  nextOutputs,
}: {
  outDir: string;
  previousOutputs: string[];
  nextOutputs: string[];
}): Promise<void> {
  const nextOutputSet = new Set(nextOutputs);
  await Promise.all(
    previousOutputs
      .filter((outputPath) => !nextOutputSet.has(outputPath))
      .map(async (outputPath) => {
        const destinationPath = resolveOutputPath(outDir, outputPath);
        if (await pathExists(destinationPath)) {
          await fs.rm(destinationPath);
        }
      }),
  );
}

function resolveOutputPath(outDir: string, outputPath: string): string {
  const destinationPath = path.resolve(outDir, outputPath);
  const relativePath = path.relative(outDir, destinationPath);
  if (relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
    throw new Error(
      `Raw output path "${outputPath}" resolves outside the build directory.`,
    );
  }
  return destinationPath;
}

async function readRawManifest({
  manifestPath,
  outDir,
}: {
  manifestPath: string;
  outDir: string;
}): Promise<string[]> {
  if (!(await pathExists(manifestPath))) {
    return [];
  }
  const content = await fs.readFile(manifestPath, 'utf-8');
  const parsed = JSON.parse(content) as RawBuildManifest;
  if (parsed.outDir !== outDir || !Array.isArray(parsed.outputPaths)) {
    return [];
  }
  if (parsed.outputPaths.some((item) => typeof item !== 'string')) {
    throw new Error(`Raw manifest at "${manifestPath}" is invalid.`);
  }
  return parsed.outputPaths;
}

async function writeRawManifest({
  manifestPath,
  outDir,
  outputPaths,
}: {
  manifestPath: string;
  outDir: string;
  outputPaths: string[];
}): Promise<void> {
  await fs.mkdir(path.dirname(manifestPath), {recursive: true});
  await fs.writeFile(
    manifestPath,
    JSON.stringify({outDir, outputPaths}, null, 2),
  );
}
