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

// file: parse-context.ts

import {ForestSettings} from './forest-settings';
import type {RouterEntity} from './model';

export class ParseContext extends ForestSettings {
  // Complete URL of the current Space.
  // Assigned by the Workspace LocaleRoot; not concatenated here.
  spaceUrl = '';
  // Current directory being parsed.
  dirPath = '';

  // Physical boundary of the current Workspace Root.
  rootDir = '';

  // Parent entity of the current directory.
  parent?: RouterEntity;

  // Position of the current entity in the parent's declaration.
  // Assigned by the parent when parsing pages or raw entries.
  // Never read from the current meta.json.
  order = -1;

  constructor(values?: Partial<ParseContext>) {
    super(values);
    Object.assign(this, values);
  }
}
