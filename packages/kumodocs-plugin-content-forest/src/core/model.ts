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
//
// file: model.ts

import {ForestSettings} from './forest-settings';

///////////////////////////////////////////////////////////////////////
// Router types

export const routerTypes = {
  File: 0,
  Directory: 1,
  Redirector: 2,
  Root: 3,
} as const;

export type RouterTypes = (typeof routerTypes)[keyof typeof routerTypes];

///////////////////////////////////////////////////////////////////////
// Meta definitions

// Raw resource declaration.
//
// A Raw entry can describe either a single file or a directory.
// The actual filesystem type is determined during Forest scanning.
//
// File:
//   router + location + optional mime
//
// Directory:
//   router + location + optional glob/exclude
//
// Raw resources do not require their own meta.json.
export interface RawMeta {
  // Public router identifier of this Raw resource.
  router: string;

  // File or directory location relative to the current directory.
  location: string;

  // MIME type for a single file.
  // When omitted, the MIME type is inferred from the file extension.
  mime?: string;

  // File matching patterns for a directory.
  // When omitted, all files are included.
  glob?: string[];

  // Files or directories excluded from a Raw directory.
  exclude?: string[];

  // Whether this Raw resource is hidden from the sidebar.
  // Only explicit false allows sidebar inclusion.
  hidden?: boolean;
}

// Metadata for a document router.
//
// pages explicitly selects document children.
// raw explicitly declares additional Raw resources.
// Runtime fields such as type, fileName, children and URLs
// are managed by Forest processing and must not be overwritten by Meta.
export interface RouterMeta {
  router?: string;
  label?: string;

  pages?: string[];

  hidden?: boolean;
  navbarIncluded?: boolean;
  defaultOpen?: boolean;
  collapsible?: boolean;
  appendChildrenToIndex?: boolean;

  position?: number;
  description?: string;
  redirect?: string;

  raw?: RawMeta[];
}

///////////////////////////////////////////////////////////////////////
// Parse context

// Context passed between recursive parsing operations.
export class ParseContext extends ForestSettings {
  // Absolute path of the directory currently being parsed.
  dirPath = '';

  // Parent entity of the current directory.
  // Undefined when parsing a forest root.
  parent?: RouterEntity;
}

///////////////////////////////////////////////////////////////////////
// Router entity

// A node in the document router tree.
//
// RouterEntity only represents data and provides predicates.
// Parsing, scanning, validation, URL generation and index generation
// are implemented as independent operations.
export class RouterEntity {
  // Public router identifier.
  router = '';

  // File path relative to ForestSettings.workingDir.
  fileName = '';

  // Display label.
  label = '';

  // Entity type determined by Forest processing.
  // This value is not configurable through meta.json.
  type: RouterTypes = routerTypes.File;

  // Ordering assigned by the parent entity.
  order?: number;

  // Whether to append the selected children list to the index page.
  appendChildrenToIndex?: boolean;

  // Whether this directory contains a Category Index document.
  hasIndex?: boolean;

  // The directory's associated index document.
  indexEntity?: RouterEntity;

  // Workspace Root display name.
  workspaceName?: string;

  // Whether this entity is hidden from the public sidebar.
  hidden?: boolean;

  // Whether this entity is included in the site navbar.
  navbarIncluded?: boolean;

  // Marks an entity as a Raw resource.
  // Both Raw files and Raw directories carry this marker.
  RawResource?: boolean;

  // MIME type of a Raw file, supplied by its parent Raw declaration
  // or inferred from its file extension.
  mime?: string;

  // Sidebar presentation settings.
  defaultOpen?: boolean;
  collapsible?: boolean;
  position?: number;

  // Description of this entity.
  description?: string;

  // URL of the document tree root.
  // Shared by entities belonging to the same document tree.
  rootUrl = '';

  // Redirect destination.
  redirect?: string;

  // Generated HTML URL of this entity.
  htmlUrl = '';

  // Generated Raw URL of this entity.
  rawUrl = '';

  // Selected document and Raw resource children.
  children: RouterEntity[] = [];

  constructor(values?: Partial<RouterEntity>) {
    Object.assign(this, values);
  }

  ///////////////////////////////////////////////////////////////////
  // Type predicates

  isFile(): boolean {
    return this.type === routerTypes.File;
  }

  isDirectory(): boolean {
    return this.type === routerTypes.Directory;
  }

  isRedirector(): boolean {
    return this.type === routerTypes.Redirector;
  }

  isRoot(): boolean {
    return this.type === routerTypes.Root;
  }

  isRawResource(): boolean {
    return this.RawResource === true;
  }

  ///////////////////////////////////////////////////////////////////
  // State predicates

  hasIndexFile(): boolean {
    return this.hasIndex === true;
  }

  isHidden(): boolean {
    return this.hidden === true;
  }

  isNavbarIncluded(): boolean {
    return this.navbarIncluded === true;
  }

  isDefaultOpen(): boolean {
    return this.defaultOpen === true;
  }

  isCollapsible(): boolean {
    return this.collapsible === true;
  }

  isAppendChildrenToIndex(): boolean {
    return this.appendChildrenToIndex === true;
  }

  ///////////////////////////////////////////////////////////////////
  // Value predicates

  hasOrder(): boolean {
    return this.order !== undefined;
  }

  hasPosition(): boolean {
    return this.position !== undefined;
  }

  hasDescription(): boolean {
    return this.description !== undefined && this.description.length > 0;
  }

  hasRedirect(): boolean {
    return this.redirect !== undefined && this.redirect.length > 0;
  }

  hasHtmlUrl(): boolean {
    return this.htmlUrl.length > 0;
  }

  hasRawUrl(): boolean {
    return this.rawUrl.length > 0;
  }

  hasChildren(): boolean {
    return this.children.length > 0;
  }
}

///////////////////////////////////////////////////////////////////////
// Forest root

// Root container of the complete document forest.
//
// The maps provide direct lookup by source path and generated URL.
// They are indexes of RouterEntity instances, not separate entity trees.
export class SpaceRoot extends ForestSettings {
  // Top-level document roots belonging to this Space.
  roots: RouterEntity[] = [];

  // Key: file path relative to workingDir.
  // Value: corresponding RouterEntity.
  forest = new Map<string, RouterEntity>();

  // Key: absolute HTML URL.
  // Value: corresponding RouterEntity.
  forestUrl = new Map<string, RouterEntity>();

  // Key: absolute Raw URL.
  // Value: corresponding Raw RouterEntity.
  forestRawUrl = new Map<string, RouterEntity>();

  // Complete URL prefix assigned by the parent LocaleRoot.
  // Space URL is independent of the physical directory structure.
  spaceUrl = '';

  constructor(values?: Partial<SpaceRoot>) {
    super();
    Object.assign(this, values);
  }
}
