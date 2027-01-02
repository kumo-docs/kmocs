// Copyright (C) 2026 Kumo inc. and its affiliates. All Rights Reserved.
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

// Forest Core
export {
  buildForest,
  getParentEntity,
  getEntityByFileName,
  getEntityByUrl,
  getRawEntityByUrl,
  getNavbarRoots,
  getSidebar,
  getSiblings,
} from './core';

export {buildIndex} from './core/build-index';

export {buildRawUrl, buildUrl} from './core/build-url';

export {buildEntity} from './core/build-entity';

export {parseMeta} from './core/parse-meta';

export {scanDir} from './core/scan-dir';

export {parseWorkspace} from './core/parse-workspace';

export {scanRawDir} from './core/scan-raw-dir';

export {SpaceRoot, RouterEntity, routerTypes} from './core/model';

export {
  ForestRoot,
  VersionsRoot,
  VersionRoot,
  I18nRoot,
  LocaleRoot,
} from './core/workspace-model';

export type {
  BuildForestOptions,
  WorkspaceConfig,
  WorkspaceRootConfig,
  ResolvedWorkspaceRoot,
  RawMeta,
  RouterMeta,
  RouterTypes,
} from './core';

// Forest Navigation
export {createNavigation} from './navigation/navigation';
export {createNavigationTree} from './navigation/projection';

export type {
  Navigation,
  NavigationNode,
  NavigationNodeType,
  NavigationTree,
  NavigationContext,
  NavigationContextOptions,
  NavbarNode,
  NavbarProjection,
  SidebarNode,
  SidebarOptions,
  SidebarProjection,
  DropdownOptions,
  DropdownProjection,
} from './navigation/types';
