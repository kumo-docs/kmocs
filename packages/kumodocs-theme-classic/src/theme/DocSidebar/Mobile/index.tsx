/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import React from 'react';
import clsx from 'clsx';
import {
  NavbarSecondaryMenuFiller,
  type NavbarSecondaryMenuComponent,
  ThemeClassNames,
} from '@kumodocs/theme-common';
import {useNavbarMobileSidebar} from '@kumodocs/theme-common/internal';
import {getSidebarBreadcrumbs} from '@kumodocs/plugin-content-docs/client';
import DocSidebarItems from '@theme/DocSidebarItems';
import type {Props} from '@theme/DocSidebar/Mobile';
import type {PropSidebarItem} from '@kumodocs/plugin-content-docs';

// The navbar renders this menu outside DocsSidebarProvider.
function getCurrentDirectoryItems(
  sidebar: readonly PropSidebarItem[],
  pathname: string,
): readonly PropSidebarItem[] {
  const ancestry = getSidebarBreadcrumbs({
    sidebarItems: [...sidebar],
    pathname,
    onlyCategories: true,
  });
  return ancestry.at(-1)?.items ?? sidebar;
}

// eslint-disable-next-line react/function-component-definition
const DocSidebarMobileSecondaryMenu: NavbarSecondaryMenuComponent<Props> = ({
  sidebar,
  path,
}) => {
  const mobileSidebar = useNavbarMobileSidebar();
  const directoryItems = getCurrentDirectoryItems(sidebar, path);
  const items = directoryItems.length > 0 ? [...directoryItems] : sidebar;
  return (
    <ul className={clsx(ThemeClassNames.docs.docSidebarMenu, 'menu__list')}>
      <DocSidebarItems
        items={items}
        activePath={path}
        onItemClick={(item) => {
          if (item.type === 'category' || item.type === 'link') {
            mobileSidebar.toggle();
          }
        }}
        level={1}
      />
    </ul>
  );
};

function DocSidebarMobile(props: Props) {
  return (
    <NavbarSecondaryMenuFiller
      component={DocSidebarMobileSecondaryMenu}
      props={props}
    />
  );
}

export default React.memo(DocSidebarMobile);
