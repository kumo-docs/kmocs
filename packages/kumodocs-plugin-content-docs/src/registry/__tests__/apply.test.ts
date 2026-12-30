/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {describe, expect, it} from 'vitest';
import {fromPartial} from '@total-typescript/shoehorn';
import {applyRegistryToDocs} from '../apply';
import type {DocMetadataBase} from '@kumodocs/plugin-content-docs';
import type {DocumentRegistry} from '../types';

describe('applyRegistryToDocs', () => {
  it('adds the registry raw URL to each registered doc', () => {
    const docs: DocMetadataBase[] = [
      fromPartial({
        id: 'intro',
        permalink: '/docs/intro',
        slug: '/intro',
      }),
    ];
    const registry: DocumentRegistry = fromPartial({
      mode: 'legacy',
      documents: [
        {
          id: 'intro',
          htmlUrl: '/docs/intro',
          rawUrl: '/docs/intro.md',
        },
      ],
    });

    expect(applyRegistryToDocs({docs, registry, baseUrl: '/'})).toEqual([
      {
        id: 'intro',
        permalink: '/docs/intro',
        slug: '/intro',
        rawUrl: '/docs/intro.md',
      },
    ]);
  });
});
