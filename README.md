# Separate Window MV3

Manifest V3 compatibility port of the Separate Window Chrome extension.

Separate Window lets you select an element on a web page and move the current tab into a popup-style Chrome window, leaving the selected area visible through content-script page adjustments. This repository contains an MV3-compatible source tree that can be loaded in Chrome developer mode.

Chinese documentation is available in [README.zh-CN.md](README.zh-CN.md).

## Status

- The loadable extension source is under `extension/`.
- The MV3 port preserves the original extension behavior model and has been manually tested for the core workflows.
- The verification script checks the manifest, referenced resources, high-risk MV2 API leftovers, and key JavaScript syntax.
- The packaging script creates a zip archive from the loadable extension source.

## Project Layout

```text
extension/                 Chrome extension source, loadable in developer mode
docs/                      Reverse-engineering, migration, verification, release notes
scripts/                   Local verification and packaging scripts
dist/                      Generated release zip, ignored by Git
```

## Quick Start

1. Open `chrome://extensions`.
2. Enable Developer mode.
3. Click **Load unpacked**.
4. Select the `extension/` directory in this repository.
5. On a normal web page, test the extension icon, select a page region, open a separate window, then test restore, refresh, video, bookmarks, and saved window size workflows.

## Verify

```bash
npm run verify
```

The verification script checks the MV3 manifest shape, file references, high-risk MV2 API residuals, and syntax for the rebuilt background and popup scripts.

## Package

```bash
npm run package
```

The package command validates the extension and writes `dist/sepwin-mv3-0.9.6.zip`. The generated archive contains the same loadable extension files from `extension/`.

This repository is not an official Chrome Web Store listing. Review [NOTICE.md](NOTICE.md) before redistributing modified builds.

## Key Changes

This upgrade followed a reverse-engineering first, re-engineering second approach instead of mechanically replacing API names:

- Replaced the MV2 persistent background page with an MV3 extension service worker.
- Replaced shared background memory state with storage-backed runtime state.
- Replaced popup access through `getBackgroundPage()` with an explicit message protocol.
- Migrated `tabs.executeScript()` to `scripting.executeScript()`.
- Migrated `browser_action` to `action`.
- Converted `web_accessible_resources` to the MV3 object declaration format.
- Preserved the original behavior model of moving the current tab into a popup window while content scripts keep only the selected region visible.

See [docs/reverse-engineering.md](docs/reverse-engineering.md) and [docs/migration-notes.md](docs/migration-notes.md) for details.

## Documentation

- [Migration notes](docs/migration-notes.md)
- [Verification record](docs/verification.md)
- [Release checklist](docs/release-checklist.md)
- [Reverse-engineering report](docs/reverse-engineering.md)
- [Changelog](CHANGELOG.md)
- [Notice](NOTICE.md)

## License Notice

The original extension author is listed in the manifest as Belousov Alexandr. No upstream license file is included in this repository. See [NOTICE.md](NOTICE.md) before redistributing this port.
