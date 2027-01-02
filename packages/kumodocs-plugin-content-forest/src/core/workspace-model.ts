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
// file: workspace-model.ts

import type {SpaceRoot} from './model';

///////////////////////////////////////////////////////////////////////
// Workspace hierarchy

// A Workspace may contain independently structured versions.
export class VersionsRoot {
  roots: VersionRoot[] = [];

  constructor(values?: Partial<VersionsRoot>) {
    Object.assign(this, values);
  }
}

// One complete and independent version context.
export class VersionRoot {
  version = '';
  versionedUrl = '';
  i18n = new I18nRoot();

  constructor(values?: Partial<VersionRoot>) {
    Object.assign(this, values);
  }
}

// Locale collection belonging to one version.
export class I18nRoot {
  roots: LocaleRoot[] = [];

  constructor(values?: Partial<I18nRoot>) {
    Object.assign(this, values);
  }
}

// One independent language context.
export class LocaleRoot {
  lang = '';
  langUrl = '';
  spaces: SpaceRoot[] = [];

  constructor(values?: Partial<LocaleRoot>) {
    Object.assign(this, values);
  }
}

// Workspace root. baseUrl belongs only to this level.
export class ForestRoot {
  baseUrl = '';
  workingDir = '';

  defaultVersion = '';
  defaultLang = '';

  versions = new VersionsRoot();

  constructor(values?: Partial<ForestRoot>) {
    Object.assign(this, values);
  }
}
