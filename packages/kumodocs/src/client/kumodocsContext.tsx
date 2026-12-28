/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import React, {type ReactNode} from 'react';
import siteConfig from '@generated/kumodocs.config';
import globalData from '@generated/globalData';
import i18n from '@generated/i18n';
import codeTranslations from '@generated/codeTranslations';
import siteMetadata from '@generated/site-metadata';
import type {KumodocsContext} from '@kumodocs/types';

// Static value on purpose: don't make it dynamic!
// Using context is still useful for testability reasons.
const contextValue: KumodocsContext = {
  siteConfig,
  siteMetadata,
  globalData,
  i18n,
  codeTranslations,
};

export const Context = React.createContext<KumodocsContext>(contextValue);

export function KumodocsContextProvider({
  children,
}: {
  children: ReactNode;
}): ReactNode {
  return <Context value={contextValue}>{children}</Context>;
}
