/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
// @vitest-environment jsdom
import {describe, expect, it} from 'vitest';
import {renderHook} from '@testing-library/react';
import {StaticRouter} from 'react-router-dom';
import {Context} from '@kumodocs/core/src/client/kumodocsContext';
import {useLocalPathname} from '../useLocalPathname';
import type {KumodocsContext} from '@kumodocs/types';

describe('useLocalPathname', () => {
  const createUseLocalPathnameMock =
    (context: KumodocsContext) => (location: string) =>
      renderHook(() => useLocalPathname(), {
        wrapper: ({children}) => (
          <Context value={context}>
            <StaticRouter location={location}>{children}</StaticRouter>
          </Context>
        ),
      }).result.current;
  it('works for baseUrl: /', () => {
    const mockUseLocalPathname = createUseLocalPathnameMock({
      siteConfig: {baseUrl: '/'},
    } as KumodocsContext);
    expect(mockUseLocalPathname('/foo')).toBe('/foo');
  });

  it('works for non-root baseUrl', () => {
    const mockUseLocalPathname = createUseLocalPathnameMock({
      siteConfig: {baseUrl: '/base/'},
    } as KumodocsContext);
    expect(mockUseLocalPathname('/base/foo')).toBe('/foo');
  });
});
