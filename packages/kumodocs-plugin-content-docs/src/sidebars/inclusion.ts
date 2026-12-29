/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type {DocumentRegistry} from '../registry/types';
import type {
  Sidebar,
  SidebarItem,
  SidebarItemCategoryLink,
  Sidebars,
} from './types';

export function filterSidebarsByAutoInclude({
  sidebars,
  registry,
  sidebarDirectories,
}: {
  sidebars: Sidebars;
  registry: DocumentRegistry;
  sidebarDirectories: {[sidebarId: string]: string};
}): Sidebars {
  return Object.fromEntries(
    Object.entries(sidebars).map(([sidebarId, sidebar]) => [
      sidebarId,
      filterSidebarByAutoInclude({
        sidebar,
        registry,
        directory: sidebarDirectories[sidebarId] ?? '.',
      }),
    ]),
  );
}

export function filterSidebarByAutoInclude({
  sidebar,
  registry,
  directory,
}: {
  sidebar: Sidebar;
  registry: DocumentRegistry;
  directory: string;
}): Sidebar {
  const includedDocIds = new Set(
    registry.documents
      .filter((document) => document.sidebarIncluded)
      .map((document) => document.id),
  );
  const registryDirectories = new Set(
    registry.directories.map((entry) => entry.directory),
  );
  const includedDirectories = new Set(
    registry.directories
      .filter((entry) => entry.sidebarIncluded)
      .map((entry) => entry.directory),
  );

  return filterSidebarItems({
    items: sidebar,
    directory,
    includedDocIds,
    registryDirectories,
    includedDirectories,
  });
}

function filterSidebarItems({
  items,
  directory,
  includedDocIds,
  registryDirectories,
  includedDirectories,
}: {
  items: SidebarItem[];
  directory: string;
  includedDocIds: Set<string>;
  registryDirectories: Set<string>;
  includedDirectories: Set<string>;
}): SidebarItem[] {
  return items.flatMap((item) =>
    filterSidebarItem({
      item,
      directory,
      includedDocIds,
      registryDirectories,
      includedDirectories,
    }),
  );
}

function filterSidebarItem({
  item,
  directory,
  includedDocIds,
  registryDirectories,
  includedDirectories,
}: {
  item: SidebarItem;
  directory: string;
  includedDocIds: Set<string>;
  registryDirectories: Set<string>;
  includedDirectories: Set<string>;
}): SidebarItem[] {
  if (item.type === 'doc' || item.type === 'ref') {
    return includedDocIds.has(item.id) ? [item] : [];
  }
  if (item.type !== 'category') {
    return [item];
  }

  const categoryDirectory = getCategoryDirectory(directory, item);
  const filteredItems = filterSidebarItems({
    items: item.items,
    directory: categoryDirectory,
    includedDocIds,
    registryDirectories,
    includedDirectories,
  });
  const filteredLink = filterCategoryLink(item.link, includedDocIds);
  const categoryExcluded =
    registryDirectories.has(categoryDirectory) &&
    !includedDirectories.has(categoryDirectory);

  if (categoryExcluded) {
    return filteredItems;
  }

  if (filteredItems.length === 0) {
    if (!filteredLink || filteredLink.type === 'generated-index') {
      return [];
    }
    return [
      {
        type: 'doc',
        id: filteredLink.id,
        label: item.label,
        ...(item.className && {className: item.className}),
        ...(item.customProps && {customProps: item.customProps}),
      },
    ];
  }

  return [
    {
      ...item,
      items: filteredItems,
      link: filteredLink,
    },
  ];
}

function filterCategoryLink(
  link: SidebarItemCategoryLink | undefined,
  includedDocIds: Set<string>,
): SidebarItemCategoryLink | undefined {
  if (!link) {
    return undefined;
  }
  if (link.type === 'doc' && !includedDocIds.has(link.id)) {
    return undefined;
  }
  return link;
}

function getCategoryDirectory(
  parentDirectory: string,
  item: SidebarItem,
): string {
  const source = (item as SidebarItem & {source?: string}).source;
  if (!source) {
    return parentDirectory;
  }
  if (parentDirectory === '.' || parentDirectory === '') {
    return source;
  }
  return `${parentDirectory}/${source}`;
}
