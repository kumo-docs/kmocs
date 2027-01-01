
#!/usr/bin/env python3
# Copyright (C) 2026 Kumo inc. and its affiliates.
#
# Update Forest phase 2:
# - Remove order from RouterMeta.
# - Complete RouterMeta structural validation.
# - Build Root / Directory / Redirector entity types.
# - Map navbarIncluded and position to RouterEntity.
#
# Run from any directory. Paths are resolved relative to this script's
# repository root. Existing files are backed up before modification.
# On failure, modified files are restored automatically.

from pathlib import Path
import shutil
import sys
import time


ROOT = Path(__file__).resolve().parent.parent

FOREST = (
    ROOT
    / "packages/kumodocs-plugin-content-docs/src/forest"
)

BACKUP = ROOT / ".backups" / (
    "forest-phase2-" + time.strftime("%Y%m%d-%H%M%S")
)


def replace_once(content: str, old: str, new: str, label: str) -> str:
    count = content.count(old)

    if count != 1:
        raise RuntimeError(
            f"{label}: expected exactly one match, found {count}"
        )

    return content.replace(old, new, 1)


def update_model(content: str) -> str:
    content = replace_once(
        content,
        "  baseUrl?: string;\n  order?: number;\n\n  pages?: string[];",
        "  baseUrl?: string;\n\n  pages?: string[];",
        "RouterMeta.order",
    )

    return content


def update_parse_meta(content: str) -> str:
    content = replace_once(
        content,
        """    'baseUrl',
    'pages',
    'hidden',
    'defaultOpen',""",
        """    'baseUrl',
    'pages',
    'hidden',
    'navbarIncluded',
    'defaultOpen',""",
        "RouterMeta allowedKeys",
    )

    content = replace_once(
        content,
        """    'hidden',
    'defaultOpen',
    'collapsible',
    'appendChildrenToIndex',
  ] as const;""",
        """    'hidden',
    'navbarIncluded',
    'defaultOpen',
    'collapsible',
    'appendChildrenToIndex',
  ] as const;""",
        "RouterMeta booleanFields",
    )

    content = replace_once(
        content,
        """  if (value.pages !== undefined) {
    if (
      !Array.isArray(value.pages) ||
      !value.pages.every((page) => typeof page === 'string')
    ) {
      fail('"pages" must be an array of strings');
    }
  }

  if (value.raw !== undefined) {""",
        """  if (value.position !== undefined && typeof value.position !== 'number') {
    fail('"position" must be a number');
  }

  if (value.pages !== undefined) {
    if (
      !Array.isArray(value.pages) ||
      !value.pages.every((page) => typeof page === 'string')
    ) {
      fail('"pages" must be an array of strings');
    }
  }

  if (value.raw !== undefined) {""",
        "RouterMeta position validation",
    )

    return content


def update_build_entity(content: str) -> str:
    content = replace_once(
        content,
        "import {RouterEntity} from './model';",
        "import {RouterEntity, routerTypes} from './model';",
        "routerTypes import",
    )

    content = replace_once(
        content,
        """  const entity = new RouterEntity({
    router: meta.router ?? '',
    label: meta.label ?? '',
    appendChildrenToIndex: meta.appendChildrenToIndex,
    defaultOpen: meta.defaultOpen,
    collapsible: meta.collapsible,
    description: meta.description,
    redirect: meta.redirect,
  });""",
        """  const type = meta.redirect !== undefined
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
  });""",
        "RouterEntity construction",
    )

    return content


UPDATES = {
    FOREST / "model.ts": update_model,
    FOREST / "parse-meta.ts": update_parse_meta,
    FOREST / "build-entity.ts": update_build_entity,
}


def main() -> int:
    original = {}
    updated = {}

    for file_path, transform in UPDATES.items():
        if not file_path.is_file():
            raise RuntimeError(f"File not found: {file_path}")

        source = file_path.read_text(encoding="utf-8")
        result = transform(source)

        if result == source:
            raise RuntimeError(f"No changes generated: {file_path}")

        original[file_path] = source
        updated[file_path] = result

    BACKUP.mkdir(parents=True, exist_ok=False)

    try:
        for file_path, source in original.items():
            relative = file_path.relative_to(ROOT)
            backup_path = BACKUP / relative
            backup_path.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(file_path, backup_path)

        for file_path, result in updated.items():
            file_path.write_text(result, encoding="utf-8")

    except Exception:
        for file_path, source in original.items():
            file_path.write_text(source, encoding="utf-8")
        raise

    print("Forest phase 2 updates applied:")
    for file_path in updated:
        print(f"  updated: {file_path.relative_to(ROOT)}")

    print(f"Backup: {BACKUP.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as error:
        print(f"ERROR: {error}", file=sys.stderr)
        sys.exit(1)
