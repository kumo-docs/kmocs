/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type {DocMetadataBase} from '@kumodocs/plugin-content-docs';
import type {DocumentRegistry} from './types';

export function applyRegistryToDocs({
  docs,
  registry,
  baseUrl,
}: {
  docs: DocMetadataBase[];
  registry: DocumentRegistry;
  baseUrl: string;
}): DocMetadataBase[] {
  const documentsById = new Map(
    registry.documents.map((document) => [document.id, document]),
  );

  return docs.flatMap((doc) => {
    const registered = documentsById.get(doc.id);
    if (!registered) {
      return registry.mode === 'multi-root' ? [] : [doc];
    }
    if (doc.permalink === registered.htmlUrl) {
      return [{...doc, rawUrl: registered.rawUrl}];
    }
    return [
      {
        ...doc,
        permalink: registered.htmlUrl,
        slug: getDocSlugFromHtmlUrl(registered.htmlUrl, baseUrl),
        rawUrl: registered.rawUrl,
      },
    ];
  });
}

function getDocSlugFromHtmlUrl(htmlUrl: string, baseUrl: string): string {
  if (baseUrl === '/') {
    return htmlUrl;
  }
  const baseUrlPrefix = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
  if (htmlUrl === baseUrlPrefix || htmlUrl === `${baseUrlPrefix}/`) {
    return '/';
  }
  if (htmlUrl.startsWith(`${baseUrlPrefix}/`)) {
    return htmlUrl.slice(baseUrlPrefix.length);
  }
  return htmlUrl;
}
