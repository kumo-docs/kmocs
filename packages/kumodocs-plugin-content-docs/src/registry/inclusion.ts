/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

export function resolveAutoInclude(
  explicitValue: boolean | undefined,
  inheritedValue: boolean,
): boolean {
  return explicitValue ?? inheritedValue;
}

export function resolveRootNavbarInclude(
  autoInclude: boolean | undefined,
): boolean {
  return autoInclude ?? true;
}
