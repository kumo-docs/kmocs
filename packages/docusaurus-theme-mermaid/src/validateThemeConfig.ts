/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {Joi} from '@kumodocs/utils-validation';
import type {ThemeConfig, UserThemeConfig} from '@kumodocs/theme-mermaid';
import type {ThemeConfigValidationContext} from '@kumodocs/types';

export const DEFAULT_THEME_CONFIG: ThemeConfig = {
  mermaid: {
    theme: {
      dark: 'dark',
      light: 'default',
    },
    options: {},
  },
};

export const Schema = Joi.object<ThemeConfig>({
  mermaid: Joi.object({
    theme: Joi.object({
      dark: Joi.string().default(DEFAULT_THEME_CONFIG.mermaid.theme.dark),
      light: Joi.string().default(DEFAULT_THEME_CONFIG.mermaid.theme.light),
    }).default(DEFAULT_THEME_CONFIG.mermaid.theme),
    options: Joi.object().default(DEFAULT_THEME_CONFIG.mermaid.options),
  }).default(DEFAULT_THEME_CONFIG.mermaid),
});

export function validateThemeConfig({
  validate,
  themeConfig,
}: ThemeConfigValidationContext<UserThemeConfig, ThemeConfig>): ThemeConfig {
  return validate(Schema, themeConfig);
}
