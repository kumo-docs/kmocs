/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type {RegistryDocument, RegistryRoot} from './types';

export function assertNoRootUrlCollisions(roots: RegistryRoot[]): void {
  const rootsByBaseUrl = new Map<string, RegistryRoot[]>();
  for (const root of roots) {
    const existing = rootsByBaseUrl.get(root.baseUrl) ?? [];
    existing.push(root);
    rootsByBaseUrl.set(root.baseUrl, existing);
  }

  const collisions = [...rootsByBaseUrl.entries()].filter(
    ([, groupedRoots]) => groupedRoots.length > 1,
  );
  if (collisions.length === 0) {
    return;
  }

  const details = collisions
    .map(
      ([baseUrl, groupedRoots]) =>
        `${baseUrl}: ${groupedRoots.map((root) => root.directory).join(', ')}`,
    )
    .join('\n');
  throw new Error(
    `Documentation roots declare duplicate baseUrl values:\n${details}`,
  );
}

export function assertNoDocumentUrlCollisions(
  documents: RegistryDocument[],
): void {
  assertNoDuplicateUrls({
    documents,
    getUrl: (document) => document.htmlUrl,
    kind: 'HTML',
  });
  assertNoDuplicateUrls({
    documents,
    getUrl: (document) => document.rawUrl,
    kind: 'Raw',
  });
}

function assertNoDuplicateUrls({
  documents,
  getUrl,
  kind,
}: {
  documents: RegistryDocument[];
  getUrl: (document: RegistryDocument) => string;
  kind: 'HTML' | 'Raw';
}): void {
  const documentsByUrl = new Map<string, RegistryDocument[]>();
  for (const document of documents) {
    const url = getUrl(document);
    const existing = documentsByUrl.get(url) ?? [];
    existing.push(document);
    documentsByUrl.set(url, existing);
  }

  const collisions = [...documentsByUrl.entries()].filter(
    ([, groupedDocuments]) => groupedDocuments.length > 1,
  );
  if (collisions.length === 0) {
    return;
  }

  const details = collisions
    .map(
      ([url, groupedDocuments]) =>
        `${url}: ${groupedDocuments
          .map((document) => document.relativeSource)
          .join(', ')}`,
    )
    .join('\n');
  throw new Error(`Documentation ${kind} URLs collide:\n${details}`);
}
