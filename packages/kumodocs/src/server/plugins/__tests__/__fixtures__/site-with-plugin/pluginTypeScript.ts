import {Joi} from '@kumodocs/utils-validation';
import {LoadContext, ThemeConfigValidationContext} from '@kumodocs/types';
export default function (context: LoadContext, options: unknown) {
  return {
    name: 'plugin-ts',
  };
}

export function validateThemeConfig({
  validate,
  themeConfig,
}: ThemeConfigValidationContext<unknown, unknown>) {
  return {tsPlugin: {joi: !!Joi}};
}
