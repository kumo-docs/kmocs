/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type {ReactNode} from 'react';
import clsx from 'clsx';
import {useLocation} from '@kumodocs/router';
import {useWindowSize} from '@kumodocs/theme-common';
import {isSamePath} from '@kumodocs/theme-common/internal';
import {
  findSidebarCategory,
  useActivePluginAndVersion,
  useCurrentSidebarSiblings,
  useDoc,
  useDocsSidebar,
} from '@kumodocs/plugin-content-docs/client';
import DocItemPaginator from '@theme/DocItem/Paginator';
import DocVersionBanner from '@theme/DocVersionBanner';
import DocVersionBadge from '@theme/DocVersionBadge';
import DocItemFooter from '@theme/DocItem/Footer';
import DocItemTOCMobile from '@theme/DocItem/TOC/Mobile';
import DocItemTOCDesktop from '@theme/DocItem/TOC/Desktop';
import DocItemContent from '@theme/DocItem/Content';
import DocBreadcrumbs from '@theme/DocBreadcrumbs';
import DocCardList from '@theme/DocCardList';
import ContentVisibility from '@theme/ContentVisibility';
import type {Props} from '@theme/DocItem/Layout';

import styles from './styles.module.css';

/**
 * Decide if the toc should be rendered, on mobile or desktop viewports
 */
function useDocTOC() {
  const {frontMatter, toc, metadata} = useDoc();
  const windowSize = useWindowSize();

  const hidden = frontMatter.hide_table_of_contents;
  const canRenderTOC = !hidden && toc.length > 0;
  const canRenderViewSource = Boolean(metadata.rawUrl);
  const canRender = canRenderTOC || canRenderViewSource;

  const mobile = canRender ? <DocItemTOCMobile /> : undefined;

  const desktop =
    canRender && (windowSize === 'desktop' || windowSize === 'ssr') ? (
      <DocItemTOCDesktop />
    ) : undefined;

  return {
    hidden: !canRender,
    mobile,
    desktop,
  };
}

function useIsCurrentDirectoryIndex(): boolean {
  const {pathname} = useLocation();
  const sidebar = useDocsSidebar();
  const activeVersion = useActivePluginAndVersion()?.activeVersion;
  const isRegisteredIndex = Boolean(
    activeVersion?.indexPaths?.some((indexPath) =>
      isSamePath(indexPath, pathname),
    ) ||
    activeVersion?.roots?.some(
      (root) => root.indexPath && isSamePath(root.indexPath, pathname),
    ),
  );
  if (isRegisteredIndex) {
    return true;
  }
  if (!sidebar) {
    return false;
  }
  return Boolean(
    findSidebarCategory(
      sidebar.items,
      (category) =>
        typeof category.href !== 'undefined' &&
        isSamePath(category.href, pathname),
    ),
  );
}

function DocItemDirectoryListing(): ReactNode {
  const {pathname} = useLocation();
  const items = useCurrentSidebarSiblings().filter(
    (item) =>
      !(
        (item.type === 'link' || item.type === 'category') &&
        typeof item.href !== 'undefined' &&
        isSamePath(item.href, pathname)
      ),
  );
  if (items.length === 0) {
    return null;
  }
  return <DocCardList items={items} className="margin-top--lg" />;
}

export default function DocItemLayout({children}: Props): ReactNode {
  const docTOC = useDocTOC();
  const {metadata} = useDoc();
  const sidebar = useDocsSidebar();
  const isDirectoryIndex = useIsCurrentDirectoryIndex();
  return (
    <div className="row">
      <div className={clsx('col', !docTOC.hidden && styles.docItemCol)}>
        <ContentVisibility metadata={metadata} />
        <DocVersionBanner />
        <div className={styles.docItemContainer}>
          <article>
            <DocBreadcrumbs />
            <DocVersionBadge />
            {docTOC.mobile}
            <DocItemContent>{children}</DocItemContent>
            {isDirectoryIndex && sidebar && <DocItemDirectoryListing />}
            <DocItemFooter />
          </article>
          <DocItemPaginator />
        </div>
      </div>
      {docTOC.desktop && <div className="col col--3">{docTOC.desktop}</div>}
    </div>
  );
}
