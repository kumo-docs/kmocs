/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {type ReactNode, useEffect, useId, useRef, useState} from 'react';
import clsx from 'clsx';
import {useLocation} from '@kumodocs/router';
import {
  findFirstSidebarItemLink,
  getSidebarBreadcrumbs,
  isVisibleSidebarItem,
  useActivePluginAndVersion,
  useDocsSidebar,
  type GlobalVersionRoot,
} from '@kumodocs/plugin-content-docs/client';
import Link from '@kumodocs/Link';
import {translate} from '@kumodocs/Translate';
import type {
  PropSidebar,
  PropSidebarItem,
  PropSidebarItemCategory,
} from '@kumodocs/plugin-content-docs';

import styles from './styles.module.css';

type DocPathSegment = {
  label: string;
  href: string | undefined;
  siblings: PropSidebarItemCategory[];
  current: boolean;
};

function getVisibleSidebarCategories(
  items: readonly PropSidebarItem[],
  activePath: string,
): PropSidebarItemCategory[] {
  return items.filter(
    (item): item is PropSidebarItemCategory =>
      item.type === 'category' && isVisibleSidebarItem(item, activePath),
  );
}

function getSidebarDirectoryHref(items: PropSidebar): string | undefined {
  for (const item of items) {
    const href = findFirstSidebarItemLink(item);
    if (href) {
      return href;
    }
  }
  return undefined;
}

function getRootOverviewHref({
  sidebarName,
  sidebarItems,
  roots,
}: {
  sidebarName: string;
  sidebarItems: PropSidebar;
  roots: GlobalVersionRoot[] | undefined;
}): string | undefined {
  const root =
    roots?.find((entry) => entry.id === sidebarName) ??
    (roots?.length === 1 ? roots[0] : undefined);
  if (root) {
    return root.indexPath ?? root.path;
  }
  return getSidebarDirectoryHref(sidebarItems);
}

function getDocPathSegments({
  sidebarName,
  sidebarItems,
  ancestry,
  pathname,
  roots,
}: {
  sidebarName: string;
  sidebarItems: PropSidebar;
  ancestry: PropSidebarItemCategory[];
  pathname: string;
  roots: GlobalVersionRoot[] | undefined;
}): DocPathSegment[] {
  const rootSegment: DocPathSegment = {
    label: sidebarName,
    href: getRootOverviewHref({sidebarName, sidebarItems, roots}),
    siblings: getVisibleSidebarCategories(sidebarItems, pathname),
    current: ancestry.length === 0,
  };

  const ancestrySegments = ancestry.map((category, index) => {
    const parentCategory = ancestry[index - 1];
    const siblingItems = parentCategory ? parentCategory.items : sidebarItems;
    return {
      label: category.label,
      href: findFirstSidebarItemLink(category),
      siblings: getVisibleSidebarCategories(siblingItems, pathname),
      current: index === ancestry.length - 1,
    };
  });

  return [rootSegment, ...ancestrySegments];
}

export default function DocPath(): ReactNode {
  const sidebar = useDocsSidebar();
  const {pathname} = useLocation();
  const roots = useActivePluginAndVersion()?.activeVersion?.roots;
  if (!sidebar) {
    return null;
  }

  const ancestry = getSidebarBreadcrumbs({
    sidebarItems: sidebar.items,
    pathname,
    onlyCategories: true,
  });
  const segments = getDocPathSegments({
    sidebarName: sidebar.name,
    sidebarItems: sidebar.items,
    ancestry,
    pathname,
    roots,
  });

  return (
    <nav
      className={styles.path}
      aria-label={translate({
        id: 'theme.docs.path.navAriaLabel',
        message: 'Directory path',
        description: 'The ARIA label for the docs directory path',
      })}>
      <ol className={styles.list}>
        {segments.map((segment, index) => (
          <PathSegment
            key={`${segment.label}-${index}`}
            segment={segment}
            showSeparator={index > 0}
          />
        ))}
      </ol>
    </nav>
  );
}

function PathSegment({
  segment,
  showSeparator,
}: {
  segment: DocPathSegment;
  showSeparator: boolean;
}): ReactNode {
  return (
    <li className={styles.item}>
      {showSeparator && (
        <span className={styles.separator} aria-hidden="true" />
      )}
      <PathSegmentControl segment={segment} />
    </li>
  );
}

function PathSegmentControl({segment}: {segment: DocPathSegment}): ReactNode {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    function handlePointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [open]);

  return (
    <div
      ref={containerRef}
      className={clsx(
        styles.segment,
        segment.current && styles.segmentCurrent,
      )}>
      {segment.href ? (
        <Link className={styles.segmentLabel} to={segment.href}>
          {segment.label}
        </Link>
      ) : (
        <span className={styles.segmentLabel}>{segment.label}</span>
      )}
      {segment.siblings.length > 0 && (
        <>
          <button
            type="button"
            className={styles.dropdownToggle}
            aria-expanded={open}
            aria-controls={menuId}
            aria-label={translate(
              {
                id: 'theme.docs.path.siblingDirectoriesAriaLabel',
                message: "Show sibling directories of '{label}'",
                description:
                  'The ARIA label for a docs path sibling directory dropdown',
              },
              {label: segment.label},
            )}
            onClick={() => setOpen((value) => !value)}
          />
          {open && (
            <SiblingDirectoryList
              id={menuId}
              siblings={segment.siblings}
              currentLabel={segment.label}
              onNavigate={() => setOpen(false)}
            />
          )}
        </>
      )}
    </div>
  );
}

function SiblingDirectoryList({
  id,
  siblings,
  currentLabel,
  onNavigate,
}: {
  id: string;
  siblings: PropSidebarItemCategory[];
  currentLabel: string;
  onNavigate: () => void;
}): ReactNode {
  return (
    <ul id={id} className={styles.dropdown}>
      {siblings.map((sibling) => {
        const href = findFirstSidebarItemLink(sibling);
        return (
          <li key={sibling.label}>
            {href ? (
              <Link
                className={clsx(
                  styles.dropdownLink,
                  sibling.label === currentLabel && styles.dropdownLinkActive,
                )}
                to={href}
                onClick={onNavigate}>
                {sibling.label}
              </Link>
            ) : (
              <span className={styles.dropdownLink}>{sibling.label}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
