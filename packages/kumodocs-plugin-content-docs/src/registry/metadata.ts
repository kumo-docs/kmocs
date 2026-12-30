/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import path from 'node:path';
import logger from '@kumodocs/logger';
import {glob} from '@kumodocs/glob';
import {fs} from '@kumodocs/fs';
import {validateDirectoryMetadata} from '../sidebars/validation';
import type {DirectoryMetadata, DirectoryMetadataMap} from '../sidebars/types';

const RootOnlyFields = ['name', 'baseUrl', 'label', 'order'] as const;

export async function readWorkspaceMetadata(
  contentPath: string,
): Promise<DirectoryMetadataMap> {
  const metadataFiles = await glob('**/meta.json', {
    cwd: contentPath,
  });

  const entries = await Promise.all(
    metadataFiles.map(async (filePath) => {
      const metadata = await readMetadataFile(contentPath, filePath);
      return [path.posix.dirname(filePath), metadata] as const;
    }),
  );

  return Object.fromEntries(entries);
}

export function assertRootMetadata(
  directory: string,
  metadata: DirectoryMetadata,
): asserts metadata is DirectoryMetadata & {name: string; baseUrl: string} {
  if (!metadata.name) {
    throw new Error(
      `Documentation root "${directory}/meta.json" must declare name.`,
    );
  }
  if (!metadata.baseUrl) {
    throw new Error(
      `Documentation root "${directory}/meta.json" must declare baseUrl.`,
    );
  }
}

export function assertDirectoryMetadata({
  directory,
  metadata,
}: {
  directory: string;
  metadata: DirectoryMetadata;
}): void {
  const unexpectedFields = RootOnlyFields.filter(
    (field) => metadata[field] !== undefined,
  );
  if (unexpectedFields.length > 0) {
    throw new Error(
      `Directory metadata "${directory}/meta.json" cannot declare root-only fields: ${unexpectedFields.join(
        ', ',
      )}.`,
    );
  }
}

async function readMetadataFile(
  contentPath: string,
  filePath: string,
): Promise<DirectoryMetadata> {
  const content = await fs.readFile(path.join(contentPath, filePath), 'utf-8');

  try {
    return validateDirectoryMetadata(JSON.parse(content));
  } catch (err) {
    logger.error`The docs directory metadata file path=${filePath} looks invalid!`;
    throw err;
  }
}
