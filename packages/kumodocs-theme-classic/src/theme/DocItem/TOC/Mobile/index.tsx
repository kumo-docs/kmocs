/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type {ReactNode} from 'react';
import clsx from 'clsx';
import {ThemeClassNames} from '@kumodocs/theme-common';
import {useDoc} from '@kumodocs/plugin-content-docs/client';

import TOCCollapsible from '@theme/TOCCollapsible';
import DocViewSource from '@theme/DocViewSource';

import styles from './styles.module.css';

export default function DocItemTOCMobile(): ReactNode {
  const {toc, frontMatter} = useDoc();
  const hideTOC = frontMatter.hide_table_of_contents || toc.length === 0;
  return (
    <div className={styles.tocMobile}>
      <DocViewSource />
      {!hideTOC && (
        <TOCCollapsible
          toc={toc}
          minHeadingLevel={frontMatter.toc_min_heading_level}
          maxHeadingLevel={frontMatter.toc_max_heading_level}
          className={clsx(ThemeClassNames.docs.docTocMobile)}
        />
      )}
    </div>
  );
}
