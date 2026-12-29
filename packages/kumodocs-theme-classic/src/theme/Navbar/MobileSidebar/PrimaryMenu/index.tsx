/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type {ReactNode} from 'react';
import {useThemeConfig} from '@kumodocs/theme-common';
import {useNavbarMobileSidebar} from '@kumodocs/theme-common/internal';
import {useDocsNavbarRoots} from '@kumodocs/plugin-content-docs/client';
import NavbarItem, {type Props as NavbarItemConfig} from '@theme/NavbarItem';

function useNavbarItems() {
  const generatedItems = useDocsNavbarRoots().map((root) => ({
    label: root.label,
    to: root.path,
    activeBasePath: root.activeBasePath,
    position: 'left' as const,
  }));
  // TODO temporary casting until ThemeConfig type is improved
  const configItems = useThemeConfig().navbar.items as NavbarItemConfig[];
  return [...generatedItems, ...configItems] as NavbarItemConfig[];
}

// The primary menu displays the navbar items
export default function NavbarMobilePrimaryMenu(): ReactNode {
  const mobileSidebar = useNavbarMobileSidebar();

  // TODO how can the order be defined for mobile?
  // Should we allow providing a different list of items?
  const items = useNavbarItems();

  return (
    <ul className="menu__list">
      {items.map((item, i) => (
        <NavbarItem
          mobile
          {...item}
          onClick={() => mobileSidebar.toggle()}
          key={i}
        />
      ))}
    </ul>
  );
}
