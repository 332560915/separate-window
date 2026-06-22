# Changelog

Chinese version: [CHANGELOG.zh-CN.md](CHANGELOG.zh-CN.md).

## 0.9.6 - 2026-06-22

- Ported the extension manifest from MV2 to MV3.
- Replaced the persistent background page with an extension service worker.
- Rebuilt background runtime state around Chrome storage instead of long-lived globals.
- Replaced direct popup-to-background object access with runtime messaging.
- Migrated script injection to `chrome.scripting.executeScript`.
- Migrated browser action APIs to `chrome.action`.
- Converted `web_accessible_resources` to the MV3 declaration format.
- Added a loadable extension source tree with `extension/`, documentation, verification, and packaging scripts.
- Added packaging for `dist/sepwin-mv3-0.9.6.zip`.

## 0.9.5 and earlier

- Original MV2 extension versions by the upstream author are not included in this repository.
