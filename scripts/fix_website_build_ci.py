#!/usr/bin/env python3
"""Fix website CI to build only the website and its workspace dependencies."""

from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent.parent
WORKFLOW = ROOT / ".github" / "workflows" / "build.yml"
LOG = ROOT / "1.txt"

CONTENT = """\
name: Build

on:
  push:
    branches:
      - '**'

  pull_request:

  workflow_dispatch:

concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

permissions:
  contents: read

jobs:
  website:
    name: Website
    runs-on: ubuntu-latest
    timeout-minutes: 45

    steps:
      - name: Checkout
        uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false

      - name: Set up pnpm and Node.js
        uses: ./.github/actions/setup
        with:
          node-version: 26.15.1
          cache: true
          install: false

      - name: Install dependencies
        run: pnpm install --frozen-lockfile --ignore-scripts

      - name: Build website and workspace dependencies
        run: pnpm --filter "...website" build
        env:
          DOCUSAURUS_PERF_LOGGER: 'true'

      - name: Upload build artifacts
        if: github.event_name != 'pull_request'
        uses: actions/upload-artifact@v4
        with:
          name: website-build-${{ github.run_id }}
          path: website/build/
          if-no-files-found: error
          retention-days: 14
"""


def main() -> int:
    if not (ROOT / "package.json").is_file():
        print(f"ERROR: repository root not found: {ROOT}")
        return 1

    if not (ROOT / "pnpm-lock.yaml").is_file():
        print("ERROR: pnpm-lock.yaml not found")
        return 1

    if not (ROOT / ".github" / "actions" / "setup" / "action.yml").is_file():
        print("ERROR: repository setup action not found")
        return 1

    if not WORKFLOW.is_file():
        print(f"ERROR: workflow not found: {WORKFLOW}")
        return 1

    backup = WORKFLOW.with_suffix(".yml.bak")
    if backup.exists():
        print(f"ERROR: backup already exists: {backup}")
        return 1

    original = WORKFLOW.read_bytes()

    try:
        backup.write_bytes(original)
        WORKFLOW.write_text(CONTENT, encoding="utf-8")
        LOG.write_text(
            "Website CI fixed.\n"
            "Install: pnpm install --frozen-lockfile --ignore-scripts\n"
            "Build: pnpm --filter \"...website\" build\n"
            "Artifact: website/build/\n"
            "Deployment: disabled\n"
            "NPM publishing: disabled\n",
            encoding="utf-8",
        )
    except Exception as exc:
        WORKFLOW.write_bytes(original)
        backup.unlink(missing_ok=True)
        print(f"ERROR: {exc}")
        print("Rollback completed.")
        return 1

    print("Website CI updated successfully.")
    print(f"Workflow: {WORKFLOW}")
    print(f"Backup: {backup}")
    print("Only website and its workspace dependencies will be built.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
