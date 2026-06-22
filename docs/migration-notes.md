# MV2 to MV3 Migration Notes

Chinese version: [migration-notes.zh-CN.md](migration-notes.zh-CN.md).

## Goal

Solve the Chrome upgrade compatibility issue for `Separate Window` by rebuilding the extension around Manifest V3 constraints while preserving the original behavior model.

## Original Behavior Model

The extension does not clone the selected page element into a new document. Its core behavior is:

1. The user selects an element through content scripts.
2. The content script hides or adjusts surrounding page DOM so the selected region remains visible.
3. The background logic moves the current tab into a Chrome `popup` window with `chrome.windows.create({ tabId, type: 'popup' })`.
4. The extension tracks the original window, popup window, selector, frame, bookmark, and size state so the tab can be restored or reopened.

Preserving this model was more important than doing a broad API name replacement.

## Key MV3 Constraints

- MV3 replaces persistent background pages with extension service workers.
- A service worker has no DOM, no `window`, and can be terminated when idle.
- Long-lived in-memory background state is unreliable and must be persisted or reconstructed.
- Popup pages cannot use `chrome.extension.getBackgroundPage()` to access background objects.
- Script injection uses `chrome.scripting.executeScript()` instead of `chrome.tabs.executeScript()`.
- `web_accessible_resources` must declare resource groups with `resources` and `matches`.

## Implemented Changes

### Manifest

- `manifest_version` changed to `3`.
- `browser_action` replaced by `action`.
- `background.scripts` and `persistent: true` replaced by `background.service_worker`.
- URL host access moved to `host_permissions`.
- Added `scripting` permission for frame script injection.
- Converted `web_accessible_resources` to MV3 object form.

### Background Runtime

- Added `js/service_worker.js` as the MV3 service worker entry.
- Added `js/mv3_background.js` as the rebuilt background implementation.
- Replaced the original shared background-page globals with storage-backed runtime helpers.
- Registered extension events at top level so they survive service worker startup rules.
- Made context menu registration idempotent.

### Popup Communication

- Removed direct background page access.
- Replaced popup calls with `chrome.runtime.sendMessage({ scope: 'popup', cmd, arg })`.
- Service worker now exposes explicit message handlers for settings, history, saved sizes, and user commands.

### Script Injection and Content Scripts

- Replaced `chrome.tabs.executeScript()` with `chrome.scripting.executeScript()`.
- Kept the original content script behavior model for page selection, DOM adjustment, video controls, iframe handling, and restore messages.
- Replaced extension URL access with `chrome.runtime.getURL()` where needed.

## Known Caveats

- MV3 service workers can still suspend between events. Runtime state must continue to be treated as recoverable state, not permanent memory.
- Browser extension APIs can behave differently on restricted Chrome pages, Web Store pages, local files, or pages with unusual frame/security policies.
- Redistribution and public GitHub publication require upstream license confirmation.
