
#!/usr/bin/env python3
"""Configure website build and GitHub Pages deployment."""

from pathlib import Path
import os
import sys

ROOT = Path(__file__).resolve().parent.parent
WORKFLOW = ROOT / ".github" / "workflows" / "build.yml"
BACKUP = WORKFLOW.with_suffix(".yml.bak")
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

jobs:
  build:
    name: Build Website
    runs-on: ubuntu-latest
    timeout-minutes: 45

    permissions:
      contents: read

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
        run: pnpm --filter "website..." run build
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

      - name: Upload GitHub Pages artifact
        if: github.ref == format('refs/heads/{0}', github.event.repository.default_branch)
        uses: actions/upload-pages-artifact@v4
        with:
          path: website/build/

  deploy:
    name: Deploy GitHub Pages
    runs-on: ubuntu-latest
    needs: build
    if: github.ref == format('refs/heads/{0}', github.event.repository.default_branch)

    permissions:
      pages: write
      id-token: write

    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}

    steps:
      - name: Deploy to GitHub Pages
        id: deployment
        uses: actions/deploy-pages@v4
"""


def atomic_write(path: Path, content: bytes) -> None:
    temp = path.with_name(path.name + ".tmp")
    try:
        temp.write_bytes(content)
        os.replace(temp, path)
    finally:
        temp.unlink(missing_ok=True)


def main() -> int:
    required = [
        ROOT / "package.json",
        ROOT / "pnpm-lock.yaml",
        ROOT / "pnpm-workspace.yaml",
        ROOT / ".github" / "actions" / "setup" / "action.yml",
        ROOT / "website" / "package.json",
    ]

    missing = [path for path in required if not path.is_file()]
    if missing:
        for path in missing:
            print(f"ERROR: required file not found: {path.relative_to(ROOT)}")
        return 1

    if not WORKFLOW.is_file():
        print(f"ERROR: workflow not found: {WORKFLOW}")
        return 1

    original = WORKFLOW.read_bytes()
    backup_created = False

    try:
        if not BACKUP.exists():
            BACKUP.write_bytes(original)
            backup_created = True
            print(f"Created backup: {BACKUP.relative_to(ROOT)}")
        else:
            print(f"Keeping existing backup: {BACKUP.relative_to(ROOT)}")

        atomic_write(WORKFLOW, CONTENT.encode("utf-8"))

        LOG.write_text(
            "Website GitHub Pages workflow updated.\n"
            'Build: pnpm --filter "website..." run build\n'
            "Build artifact: website/build/\n"
            "Pages artifact: website/build/\n"
            "Deployment: default branch only\n"
            "Pull requests: build only, no deployment\n"
            "NPM publishing: disabled\n",
            encoding="utf-8",
        )

    except Exception as exc:
        try:
            atomic_write(WORKFLOW, original)
            if backup_created:
                BACKUP.unlink(missing_ok=True)
            print("Rollback completed.")
        except Exception as rollback_error:
            print(f"ROLLBACK ERROR: {rollback_error}")
            print(f"Original backup: {BACKUP}")

        print(f"ERROR: {exc}")
        return 1

    print("GitHub Pages workflow updated successfully.")
    print(f"Workflow: {WORKFLOW.relative_to(ROOT)}")
    print(f"Backup: {BACKUP.relative_to(ROOT)}")
    print("Build: website and workspace dependencies")
    print("Deploy: GitHub Pages, default branch only")
    return 0


if __name__ == "__main__":
    sys.exit(main())
