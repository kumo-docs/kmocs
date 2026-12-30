/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type {DirectoryMetadata} from '../sidebars/types';

export type WorkspaceMode = 'legacy' | 'multi-root';

export type DocumentFormat = 'md' | 'mdx';

export type RegistryRoot = {
  id: string;
  directory: string;
  contentPath: string;
  name: string;
  baseUrl: string;
  label: string;
  order: number | undefined;
  autoInclude: boolean;
  navbarIncluded: boolean;
  metadata: DirectoryMetadata;
  htmlUrl: string;
  indexDocId: string | undefined;
  indexHtmlUrl: string | undefined;
};

export type RegistryDirectory = {
  rootId: string;
  directory: string;
  autoInclude: boolean;
  sidebarIncluded: boolean;
  metadata: DirectoryMetadata | undefined;
  htmlUrl: string;
  indexDocId: string | undefined;
  indexHtmlUrl: string | undefined;
};

export type RegistryRawFile = {
  rootId: string;
  directory: string;
  publicUrl: string;
  outputPath: string;
  sourcePath: string;
  relativeSource: string;
};

export type RegistryDocument = {
  id: string;
  rootId: string;
  source: string;
  relativeSource: string;
  format: DocumentFormat;
  directory: string;
  isDirectoryIndex: boolean;
  htmlUrl: string;
  rawUrl: string;
  htmlOutputPath: string;
  rawOutputPath: string;
  autoInclude: boolean;
  sidebarIncluded: boolean;
  draft: boolean;
  metadata: DirectoryMetadata | undefined;
};

export type DocumentRegistry = {
  mode: WorkspaceMode;
  workspacePath: string;
  roots: RegistryRoot[];
  directories: RegistryDirectory[];
  documents: RegistryDocument[];
  rawFiles: RegistryRawFile[];
};
