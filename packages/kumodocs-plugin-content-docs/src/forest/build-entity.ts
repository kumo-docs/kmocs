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
// file: build-entity.ts

// Build a RouterEntity from validated RouterMeta.
//
// Processing:
// 1. Create a RouterEntity from the declared Meta fields.
// 2. Assign the entity order from ParseContext.
// 3. Inherit hidden state from the parent entity.
// 4. Inherit rootUrl from the parent entity.
// 5. Resolve the effective baseUrl in ParseContext.
// 6. Return the constructed RouterEntity.
//
// Entity construction:
//
// - Entity fields are populated from the validated RouterMeta.
// - The current entity's order comes from ParseContext.order.
// - Effective hidden state is calculated as:
//   parentHidden || (meta.hidden ?? false).
// - The root entity uses its own router as rootUrl.
// - Child entities inherit rootUrl from their parent entity.
//
// Settings inheritance:
//
// - baseUrl inherits from the parent ParseContext when omitted.
// - An explicitly declared baseUrl overrides the inherited value.
// - The effective baseUrl is stored in ParseContext for subsequent
//   child processing.
// - A valid baseUrl must exist after inheritance.
//
// This module does not:
//
// - Read or parse meta.json.
// - Validate Meta configuration.
// - Scan directories or recursively build child entities.
// - Check filesystem entry existence or type.
// - Create Raw entities.
// - Generate HTML URLs or Raw URLs.

// Build a RouterEntity from validated Meta and the current context.
import {RouterEntity, routerTypes} from './model';
import {setEntityBaseUrl} from './entity-context';
import type {RouterMeta} from './model';
import type {ParseContext} from './parse-context';

export function buildEntity(
  meta: RouterMeta,
  context: ParseContext,
): RouterEntity {
  const type =
    meta.redirect !== undefined
      ? routerTypes.Redirector
      : context.parent
        ? routerTypes.Directory
        : routerTypes.Root;

  const entity = new RouterEntity({
    type,
    router: meta.router ?? '',
    label: meta.label ?? '',
    appendChildrenToIndex: meta.appendChildrenToIndex,
    navbarIncluded: meta.navbarIncluded,
    defaultOpen: meta.defaultOpen,
    collapsible: meta.collapsible,
    position: meta.position,
    description: meta.description,
    redirect: meta.redirect,
  });

  try {
    inheritEntitySettings(entity, meta, context);
  } catch (error) {
    throw new Error(
      `Failed to inherit Entity settings in "${context.dirPath}": ${errorMessage(error)}`,
      {cause: error},
    );
  }

  return entity;
}

// Inherit settings from the parent context.
// Modify the current Entity and ParseContext directly.
function inheritEntitySettings(
  entity: RouterEntity,
  meta: RouterMeta,
  context: ParseContext,
): void {
  entity.order = context.order;

  entity.hidden = (context.parent?.hidden ?? false) || (meta.hidden ?? false);

  entity.rootUrl = context.parent?.rootUrl ?? entity.router;

  context.baseUrl = meta.baseUrl ?? context.baseUrl;

  if (!context.baseUrl) {
    throw new Error('Forest baseUrl is required.');
  }

  setEntityBaseUrl(entity, context.baseUrl);

  entity.baseUrl = context.baseUrl;
}

// Convert an error into a readable message.
function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
