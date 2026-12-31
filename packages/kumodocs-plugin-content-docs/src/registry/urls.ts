/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import path from 'node:path';
import {normalizeUrl, posixPath} from '@kumodocs/utils';
import {addLeadingSlash, addTrailingSlash} from '@kumodocs/utils-common';
import getSlug from '../slug';
import {stripPathNumberPrefixes} from '../numberPrefix';
import {isCategoryIndex, toCategoryIndexMatcherParam} from '../docs';
import type {
  DocMetadataBase,
  PluginOptions,
} from '@kumodocs/plugin-content-docs';
import type {WorkspaceMode} from './types';

export function getRegistryHtmlUrl({
  mode,
  versionPath,
  baseUrl,
  routeBasePath,
  rootBaseUrl,
  doc,
  rootDirectory,
  options,
}: {
  mode: WorkspaceMode;
  versionPath: string;
  baseUrl: string;
  routeBasePath: string;
  rootBaseUrl: string;
  doc: DocMetadataBase;
  rootDirectory: string;
  options: Pick<PluginOptions, 'numberPrefixParser'>;
}): string {
  if (mode === 'legacy') {
    return doc.permalink;
  }

  const relativeSlug = getRootRelativeSlug({doc, rootDirectory, options});
  const versionSuffix = getVersionPathSuffix({
    versionPath,
    baseUrl,
    routeBasePath,
  });
  return normalizeUrl([baseUrl, rootBaseUrl, versionSuffix, relativeSlug]);
}

export function getRegistryRawUrl({
  htmlUrl,
  relativeSource,
  isDirectoryIndex,
}: {
  htmlUrl: string;
  relativeSource: string;
  isDirectoryIndex: boolean;
}): string {
  const extension = path.posix.extname(relativeSource);
  if (isDirectoryIndex) {
    return normalizeUrl([htmlUrl, `index${extension}`]);
  }
  return `${htmlUrl.replace(/\/$/, '')}${extension}`;
}

export function getRegistryOutputPaths({
  htmlUrl,
  rawUrl,
  baseUrl,
}: {
  htmlUrl: string;
  rawUrl: string;
  baseUrl: string;
}): {htmlOutputPath: string; rawOutputPath: string} {
  const htmlPathname = removeBaseUrl(htmlUrl, baseUrl);
  const htmlOutputPath = posixPath(
    path.join(htmlPathname.replace(/^[/\\]/, ''), 'index.html'),
  );
  return {
    htmlOutputPath,
    rawOutputPath: getRawOutputPath({rawUrl, baseUrl}),
  };
}

export function getRawOutputPath({
  rawUrl,
  baseUrl,
}: {
  rawUrl: string;
  baseUrl: string;
}): string {
  return posixPath(removeBaseUrl(rawUrl, baseUrl).replace(/^[/\\]/, ''));
}

export function isRegistryDirectoryIndex(doc: DocMetadataBase): boolean {
  return isCategoryIndex(toCategoryIndexMatcherParam(doc));
}

export function getDirectoryHtmlUrl({
  mode,
  versionPath,
  baseUrl,
  routeBasePath,
  rootBaseUrl,
  rootDirectory,
  directory,
  options,
}: {
  mode: WorkspaceMode;
  versionPath: string;
  baseUrl: string;
  routeBasePath: string;
  rootBaseUrl: string;
  rootDirectory: string;
  directory: string;
  options: Pick<PluginOptions, 'numberPrefixParser'>;
}): string {
  const relativeSlug = getDirectoryRelativeSlug({
    rootDirectory,
    directory,
    options,
  });
  if (mode === 'legacy') {
    return normalizeUrl([versionPath, relativeSlug]);
  }
  const versionSuffix = getVersionPathSuffix({
    versionPath,
    baseUrl,
    routeBasePath,
  });
  return normalizeUrl([baseUrl, rootBaseUrl, versionSuffix, relativeSlug]);
}

function getDirectoryRelativeSlug({
  rootDirectory,
  directory,
  options,
}: {
  rootDirectory: string;
  directory: string;
  options: Pick<PluginOptions, 'numberPrefixParser'>;
}): string {
  const relativeDirectory =
    rootDirectory === '.'
      ? directory
      : directory === rootDirectory
        ? '.'
        : directory.slice(rootDirectory.length + 1);
  if (relativeDirectory === '.' || relativeDirectory === '') {
    return '/';
  }
  return addLeadingSlash(
    addTrailingSlash(
      stripPathNumberPrefixes(relativeDirectory, options.numberPrefixParser),
    ),
  );
}

function getRootRelativeSlug({
  doc,
  rootDirectory,
  options,
}: {
  doc: DocMetadataBase;
  rootDirectory: string;
  options: Pick<PluginOptions, 'numberPrefixParser'>;
}): string {
  const relativeSource = getRootRelativeSource(doc, rootDirectory);
  const sourceDirName = path.posix.dirname(relativeSource);
  const sourceFileNameWithoutExtension = path.posix.basename(
    relativeSource,
    path.posix.extname(relativeSource),
  );
  const parseNumberPrefixes = doc.frontMatter.parse_number_prefixes ?? true;
  const {filename: unprefixedFileName} = parseNumberPrefixes
    ? options.numberPrefixParser(sourceFileNameWithoutExtension)
    : {filename: sourceFileNameWithoutExtension};
  const baseID = doc.frontMatter.id ?? unprefixedFileName;

  return getSlug({
    baseID,
    source: relativeSource,
    sourceDirName,
    frontMatterSlug: doc.frontMatter.slug,
    stripDirNumberPrefixes: parseNumberPrefixes,
    numberPrefixParser: options.numberPrefixParser,
  });
}

function getRootRelativeSource(
  doc: DocMetadataBase,
  rootDirectory: string,
): string {
  const relativeSource = getWorkspaceRelativeSource(doc);
  if (rootDirectory === '.') {
    return relativeSource;
  }
  return relativeSource.slice(rootDirectory.length + 1);
}

export function getWorkspaceRelativeSource(doc: DocMetadataBase): string {
  if (doc.sourceDirName === '.') {
    return path.posix.basename(doc.source);
  }
  return posixPath(
    path.posix.join(doc.sourceDirName, path.posix.basename(doc.source)),
  );
}

export function getRootRoutePath({
  baseUrl,
  rootBaseUrl,
  versionPath,
  routeBasePath,
}: {
  baseUrl: string;
  rootBaseUrl: string;
  versionPath: string;
  routeBasePath: string;
}): string {
  return normalizeUrl([
    baseUrl,
    rootBaseUrl,
    getVersionPathSuffix({versionPath, baseUrl, routeBasePath}),
  ]);
}

export function getVersionPathSuffix({
  versionPath,
  baseUrl,
  routeBasePath,
}: {
  versionPath: string;
  baseUrl: string;
  routeBasePath: string;
}): string {
  const prefix = normalizeUrl([baseUrl, routeBasePath]);
  if (versionPath === prefix) {
    return '';
  }
  const prefixWithSlash = prefix.endsWith('/') ? prefix : `${prefix}/`;
  if (versionPath.startsWith(prefixWithSlash)) {
    return versionPath.slice(prefixWithSlash.length).replace(/\/$/, '');
  }
  return '';
}

function removeBaseUrl(pathname: string, baseUrl: string): string {
  return baseUrl === '/'
    ? pathname
    : pathname.replace(new RegExp(`^${baseUrl}`), '/');
}
