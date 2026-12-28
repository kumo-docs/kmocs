
#!/usr/bin/env python3
"""Rename first-party Docusaurus package directories to KumoDocs."""

from pathlib import Path
import os
import sys

ROOT = Path(__file__).resolve().parent.parent
PACKAGES = ROOT / "packages"
LOG = ROOT / "1.txt"

SKIP_DIRS = {
    ".git",
    "node_modules",
    ".turbo",
    ".next",
    "coverage",
    "dist",
    ".cache",
}

def log(message):
    print(message)
    with LOG.open("a", encoding="utf-8") as f:
        f.write(message + "\n")


def get_mapping():
    mapping = {}

    for source in sorted(PACKAGES.iterdir()):
        if not source.is_dir() or source.is_symlink():
            continue

        name = source.name

        if name == "docusaurus":
            target_name = "kumodocs"
        elif name.startswith("docusaurus-"):
            target_name = "kumodocs-" + name[len("docusaurus-"):]
        else:
            continue

        mapping[name] = target_name

    return mapping


def preflight(mapping):
    errors = []

    for old, new in mapping.items():
        source = PACKAGES / old
        target = PACKAGES / new

        if target.exists() or target.is_symlink():
            errors.append(
                f"Target already exists: {target.relative_to(ROOT)}"
            )

    if errors:
        for error in errors:
            log("ERROR: " + error)
        raise RuntimeError("Directory rename conflict; no changes applied.")


def rename_directories(mapping):
    renamed = 0

    for old, new in mapping.items():
        source = PACKAGES / old
        target = PACKAGES / new

        if not source.exists():
            continue

        source.rename(target)
        log(f"RENAME: packages/{old} -> packages/{new}")
        renamed += 1

    return renamed


def rewrite_path_references(mapping):
    replacements = []

    for old, new in mapping.items():
        replacements.extend([
            (f"packages/{old}".encode(), f"packages/{new}".encode()),
            (f"packages\\{old}".encode(), f"packages\\{new}".encode()),
        ])

    changed_files = 0
    changed_references = 0

    for current, dirs, files in os.walk(ROOT):
        dirs[:] = [
            d for d in dirs
            if d not in SKIP_DIRS
            and not (Path(current) / d).is_symlink()
        ]

        for filename in files:
            path = Path(current) / filename

            if path.is_symlink() or path == LOG:
                continue

            try:
                content = path.read_bytes()
            except OSError:
                continue

            if b"\x00" in content:
                continue

            updated = content
            count = 0

            for old, new in replacements:
                occurrences = updated.count(old)
                if occurrences:
                    updated = updated.replace(old, new)
                    count += occurrences

            if count:
                path.write_bytes(updated)
                changed_files += 1
                changed_references += count
                log(
                    f"UPDATE: {path.relative_to(ROOT)} "
                    f"({count} path references)"
                )

    return changed_files, changed_references


def main():
    LOG.write_text("", encoding="utf-8")

    if not PACKAGES.is_dir():
        raise RuntimeError("packages directory not found")

    mapping = get_mapping()

    if not mapping:
        log("No Docusaurus package directories found.")
        return

    log("===== DIRECTORY MAPPING =====")

    for old, new in mapping.items():
        log(f"packages/{old} -> packages/{new}")

    # All destinations must be free before moving anything.
    preflight(mapping)

    log("===== RENAME DIRECTORIES =====")
    renamed = rename_directories(mapping)

    log("===== UPDATE PATH REFERENCES =====")
    files, references = rewrite_path_references(mapping)

    log("===== SUMMARY =====")
    log(f"Directories renamed: {renamed}")
    log(f"Files updated: {files}")
    log(f"Path references updated: {references}")
    log("Package names and Docusaurus APIs were not modified.")
    log("Migration batch completed.")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        log(f"FATAL: {exc}")
        sys.exit(1)
