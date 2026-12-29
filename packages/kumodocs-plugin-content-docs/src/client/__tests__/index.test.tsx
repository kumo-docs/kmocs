/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
// @vitest-environment jsdom
import {describe, expect, it, vi} from 'vitest';
import {memo, type ReactNode} from 'react';
import {act, render, renderHook} from '@testing-library/react';
import {MemoryRouter, useHistory} from 'react-router-dom';
import {fromPartial} from '@total-typescript/shoehorn';
import {Context} from '@kumodocs/core/src/client/kumodocsContext';
import {
  useActiveDocContext,
  useActivePlugin,
  useActivePluginAndVersion,
  useDocVersionSuggestions,
  useDocsNavbarRoots,
  useDocsPreferredVersion,
  DocsPreferredVersionContextProvider,
} from '../index';
import type {GlobalPluginData} from '../index';
import type {KumodocsContext} from '@kumodocs/types';

const docsData: GlobalPluginData = fromPartial({
  path: '/docs',
  versions: [
    {
      name: 'current',
      path: '/docs/next',
      isLast: false,
      docs: [
        {id: 'intro', path: '/docs/next/intro'},
        {id: 'guide', path: '/docs/next/guide'},
      ],
    },
    {
      name: '1.0.0',
      path: '/docs',
      isLast: true,
      docs: [
        {id: 'intro', path: '/docs/intro'},
        {id: 'guide', path: '/docs/guide'},
      ],
    },
  ],
});

const communityData: GlobalPluginData = fromPartial({
  path: '/community',
  versions: [{name: 'current', path: '/community'}],
});

// Must be stable, like in a real site, or the hooks can't return stable values
const kumodocsContext: KumodocsContext = fromPartial({
  siteConfig: {themeConfig: {docs: {versionPersistence: 'localStorage'}}},
  globalData: {
    'kumodocs-plugin-content-docs': {
      default: docsData,
      community: communityData,
    },
  },
});

function TestProviders({children}: {children: ReactNode}) {
  return (
    <MemoryRouter initialEntries={['/docs/next/intro']}>
      <Context value={kumodocsContext}>{children}</Context>
    </MemoryRouter>
  );
}

function renderHookWithHistory<T>(useHook: () => T) {
  const {result, rerender} = renderHook(
    () => ({value: useHook(), history: useHistory()}),
    {wrapper: TestProviders},
  );
  return {
    result,
    rerender,
    navigate: (pathname: string) =>
      act(() => result.current.history.push(pathname)),
  };
}

describe('useActivePlugin', () => {
  it('returns the same object across re-renders', () => {
    const {result, rerender} = renderHookWithHistory(() =>
      useActivePlugin({failfast: true}),
    );
    const firstValue = result.current.value;
    expect(firstValue).toEqual({pluginId: 'default', pluginData: docsData});

    rerender();

    expect(result.current.value).toBe(firstValue);
  });

  it('returns the same object after navigating within the same plugin', () => {
    const {result, navigate} = renderHookWithHistory(() => useActivePlugin());
    const firstValue = result.current.value;

    navigate('/docs/intro');

    expect(result.current.value).toBe(firstValue);
  });

  it('returns a new object after navigating to another plugin', () => {
    const {result, navigate} = renderHookWithHistory(() => useActivePlugin());
    const firstValue = result.current.value;

    navigate('/community/intro');

    expect(result.current.value).not.toBe(firstValue);
    expect(result.current.value).toEqual({
      pluginId: 'community',
      pluginData: communityData,
    });
  });
});

describe('useActivePluginAndVersion', () => {
  it('returns the same object across re-renders', () => {
    const {result, rerender} = renderHookWithHistory(() =>
      useActivePluginAndVersion(),
    );
    const firstValue = result.current.value;
    expect(firstValue).toEqual({
      activePlugin: {pluginId: 'default', pluginData: docsData},
      activeVersion: docsData.versions[0],
    });

    rerender();

    expect(result.current.value).toBe(firstValue);
  });

  it('returns the same object after navigating within the same version', () => {
    const {result, navigate} = renderHookWithHistory(() =>
      useActivePluginAndVersion(),
    );
    const firstValue = result.current.value;

    navigate('/docs/next/other-doc');

    expect(result.current.value).toBe(firstValue);
  });

  it('returns a new object after navigating to another version', () => {
    const {result, navigate} = renderHookWithHistory(() =>
      useActivePluginAndVersion(),
    );
    const firstValue = result.current.value;

    navigate('/docs/intro');

    expect(result.current.value).not.toBe(firstValue);
    expect(result.current.value).toEqual({
      activePlugin: {pluginId: 'default', pluginData: docsData},
      activeVersion: docsData.versions[1],
    });
  });
});

describe('useActiveDocContext', () => {
  it('returns the same object across re-renders', () => {
    const {result, rerender} = renderHookWithHistory(() =>
      useActiveDocContext('default'),
    );
    const firstValue = result.current.value;
    expect(firstValue).toEqual({
      activeVersion: docsData.versions[0],
      activeDoc: docsData.versions[0]!.docs[0],
      alternateDocVersions: {
        current: docsData.versions[0]!.docs[0],
        '1.0.0': docsData.versions[1]!.docs[0],
      },
    });

    rerender();

    expect(result.current.value).toBe(firstValue);
  });

  it('returns the same object after navigating between non-doc pages', () => {
    const {result, navigate} = renderHookWithHistory(() =>
      useActiveDocContext('default'),
    );

    navigate('/blog');
    const nonDocValue = result.current.value;
    expect(nonDocValue).toEqual({
      activeVersion: undefined,
      activeDoc: undefined,
      alternateDocVersions: {},
    });

    navigate('/about');

    expect(result.current.value).toBe(nonDocValue);
  });

  it('returns a new object after navigating to another doc', () => {
    const {result, navigate} = renderHookWithHistory(() =>
      useActiveDocContext('default'),
    );
    const firstValue = result.current.value;

    navigate('/docs/next/guide');

    expect(result.current.value).not.toBe(firstValue);
    expect(result.current.value.activeDoc).toEqual(
      docsData.versions[0]!.docs[1],
    );
  });
});

describe('useDocVersionSuggestions', () => {
  it('returns the same object across re-renders', () => {
    const {result, rerender} = renderHookWithHistory(() =>
      useDocVersionSuggestions('default'),
    );
    const firstValue = result.current.value;
    expect(firstValue).toEqual({
      latestVersionSuggestion: docsData.versions[1],
      latestDocSuggestion: docsData.versions[1]!.docs[0],
    });

    rerender();

    expect(result.current.value).toBe(firstValue);
  });

  it('returns the same object after navigating to a doc with the same suggestions', () => {
    const {result, navigate} = renderHookWithHistory(() =>
      useDocVersionSuggestions('default'),
    );
    const firstValue = result.current.value;

    navigate('/docs/intro');

    expect(result.current.value).toBe(firstValue);
  });

  it('returns the same object after navigating between non-doc pages', () => {
    const {result, navigate} = renderHookWithHistory(() =>
      useDocVersionSuggestions('default'),
    );

    navigate('/blog');
    const nonDocValue = result.current.value;
    expect(nonDocValue).toEqual({
      latestVersionSuggestion: docsData.versions[1],
      latestDocSuggestion: undefined,
    });

    navigate('/about');

    expect(result.current.value).toBe(nonDocValue);
  });

  it('returns a new object after navigating to another doc', () => {
    const {result, navigate} = renderHookWithHistory(() =>
      useDocVersionSuggestions('default'),
    );
    const firstValue = result.current.value;

    navigate('/docs/next/guide');

    expect(result.current.value).not.toBe(firstValue);
    expect(result.current.value.latestDocSuggestion).toEqual(
      docsData.versions[1]!.docs[1],
    );
  });
});

describe('useDocsNavbarRoots', () => {
  const defaultNavbarRoots = [
    {
      id: 'summary',
      label: 'Summary',
      path: '/summary/',
      activeBasePath: '/summary',
    },
  ];
  const dogfoodNavbarRoots = [
    {
      id: 'application',
      label: 'Application',
      path: '/tests/multi-root/application/',
      activeBasePath: '/tests/multi-root/application',
    },
  ];
  const navbarKumodocsContext: KumodocsContext = fromPartial({
    siteConfig: {themeConfig: {docs: {versionPersistence: 'localStorage'}}},
    globalData: {
      'kumodocs-plugin-content-docs': {
        default: fromPartial({
          path: '/docs',
          versions: [
            {
              name: 'current',
              path: '/docs',
              isLast: true,
              docs: [{id: 'intro', path: '/docs/intro'}],
            },
          ],
          navbarRoots: defaultNavbarRoots,
        }),
        'multi-root-tests': fromPartial({
          path: '/tests/multi-root',
          versions: [
            {
              name: 'current',
              path: '/tests/multi-root',
              isLast: true,
              rootPaths: ['/tests/multi-root/application'],
              docs: [
                {
                  id: 'application/index',
                  path: '/tests/multi-root/application/',
                },
              ],
            },
          ],
          navbarRoots: dogfoodNavbarRoots,
        }),
      },
    },
  });

  function renderNavbarRoots(initialPathname: string) {
    function NavbarProviders({children}: {children: ReactNode}) {
      return (
        <MemoryRouter initialEntries={[initialPathname]}>
          <Context value={navbarKumodocsContext}>{children}</Context>
        </MemoryRouter>
      );
    }

    const {result} = renderHook(
      () => ({value: useDocsNavbarRoots(), history: useHistory()}),
      {wrapper: NavbarProviders},
    );
    return result;
  }

  it('returns the default plugin roots outside docs pages', () => {
    const result = renderNavbarRoots('/');
    expect(result.current.value).toEqual(defaultNavbarRoots);
  });

  it('returns only the active plugin roots on a docs page', () => {
    const result = renderNavbarRoots('/tests/multi-root/application/');
    expect(result.current.value).toEqual(dogfoodNavbarRoots);
  });
});

function PreferredVersionConsumer({onRender}: {onRender: () => void}) {
  useDocsPreferredVersion('default');
  onRender();
  return null;
}
const MemoizedPreferredVersionConsumer = memo(PreferredVersionConsumer);

describe('DocsPreferredVersionContextProvider', () => {
  it('does not re-render memoized consumers when re-rendered', () => {
    const onConsumerRender = vi.fn();
    // A new element on each call, or React skips the re-render
    const renderTree = () => (
      <TestProviders>
        <DocsPreferredVersionContextProvider>
          <MemoizedPreferredVersionConsumer onRender={onConsumerRender} />
        </DocsPreferredVersionContextProvider>
      </TestProviders>
    );
    const {rerender} = render(renderTree());
    const mountRenderCount = onConsumerRender.mock.calls.length;

    rerender(renderTree());

    expect(onConsumerRender).toHaveBeenCalledTimes(mountRenderCount);
  });
});
