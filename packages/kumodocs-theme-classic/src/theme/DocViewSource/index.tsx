/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type {ReactNode} from 'react';
import {useDoc} from '@kumodocs/plugin-content-docs/client';
import Link from '@kumodocs/Link';
import {translate} from '@kumodocs/Translate';

import styles from './styles.module.css';

export default function DocViewSource(): ReactNode {
  const {metadata} = useDoc();
  if (!metadata.rawUrl) {
    return null;
  }

  return (
    <Link
      className={styles.viewSource}
      to={metadata.rawUrl}
      target="_blank"
      rel="noopener noreferrer">
      <CodeFileIcon />
      {translate({
        id: 'theme.docs.viewSource',
        message: 'View Source',
        description: 'The label of the docs View Source link',
      })}
    </Link>
  );
}

function CodeFileIcon(): ReactNode {
  return (
    <svg
      className={styles.icon}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zm0 2.5L17.5 8H14zM9.7 16.3 7.4 14l2.3-2.3 1.1 1.1L9.6 14l1.2 1.2zm4.6 0-1.1-1.1 1.2-1.2-1.2-1.2 1.1-1.1L16.6 14z" />
    </svg>
  );
}
