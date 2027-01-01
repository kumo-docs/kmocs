/**
 * Shared Category Index matching rules.
 */

import path from 'node:path';
import type {
  CategoryIndexMatcher,
  DocMetadataBase,
} from '@kumodocs/plugin-content-docs';

export const isCategoryIndex: CategoryIndexMatcher = ({
  fileName,
  directories,
}): boolean => {
  const eligibleDocIndexNames = [
    'index',
    'readme',
    directories[0]?.toLowerCase(),
  ];

  return eligibleDocIndexNames.includes(fileName.toLowerCase());
};

export function toCategoryIndexMatcherParam({
  source,
  sourceDirName,
}: Pick<
  DocMetadataBase,
  'source' | 'sourceDirName'
>): Parameters<CategoryIndexMatcher>[0] {
  return {
    fileName: path.posix.parse(source).name,
    extension: path.posix.parse(source).ext,
    directories: sourceDirName.split(path.posix.sep).reverse(),
  };
}
