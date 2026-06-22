# Reverse-Engineering Report

Chinese version: [reverse-engineering.zh-CN.md](reverse-engineering.zh-CN.md).

## Goal and Scope

The goal was to fix the Chrome compatibility break caused by the retirement of Manifest V2 while preserving the original Separate Window behavior model. The work started with reverse engineering the MV2 extension and then rebuilding the parts that could not be carried forward unchanged.

The analysis covered the original manifest, background scripts, popup scripts, content scripts, frame/video handling, stored settings, bookmarks, and Chrome MV3 migration requirements.

## Chrome MV3 Constraints

The relevant MV3 constraints are:

- Persistent MV2 background pages are replaced by extension service workers.
- Service workers have no DOM or `window` object and can be stopped while idle.
- Runtime state that must survive worker suspension cannot live only in global variables.
- Popup pages cannot call `chrome.extension.getBackgroundPage()` to access background objects.
- Dynamic script injection must use `chrome.scripting.executeScript()` instead of `chrome.tabs.executeScript()`.
- `browser_action` is replaced by `action`.
- `web_accessible_resources` must use the MV3 object declaration format.
- Extension code must be packaged locally and cannot rely on remotely hosted JavaScript.

These constraints mean the upgrade is not a simple manifest version bump. The background runtime, state model, popup communication, and frame injection path all needed to be reworked.

## Original Behavior Model

Separate Window does not clone the selected element into a new page. Its core behavior is:

1. The popup asks the current tab to start element selection.
2. Content scripts let the user select a page region and calculate a selector and window geometry.
3. Content scripts hide or adjust surrounding DOM so the selected region remains visible.
4. Background logic moves the current tab into a Chrome popup window with `chrome.windows.create({ tabId, type: 'popup' })`.
5. Background state tracks the original window, popup window, selector, duplicate tab, bookmark state, and saved size so the tab can be restored or reopened.

This model was preserved because it is the real behavior users expect from the extension.

## Main Incompatibilities

| Area | MV2 behavior | MV3 problem | Re-engineering direction |
|---|---|---|---|
| Manifest | `manifest_version: 2`, persistent background page, `browser_action` | MV2 is no longer supported | Use MV3 manifest, service worker, `action`, host permissions, and MV3 resources |
| Background state | Shared long-lived globals such as tab/window tracking state | Service workers can stop and lose memory | Store runtime state through Chrome storage-backed helpers |
| Popup communication | Popup reads background objects directly through `getBackgroundPage()` | MV3 has no background page window | Use explicit `chrome.runtime.sendMessage()` commands |
| Script injection | `chrome.tabs.executeScript()` | API removed for MV3 extensions | Use `chrome.scripting.executeScript()` with tab and frame targets |
| Frame/video path | Background injects helper scripts into frames | Must preserve frame-targeted injection semantics | Keep frame discovery and inject through the MV3 scripting API |
| Resources | MV2 `web_accessible_resources` array | MV3 requires resource groups with matches | Convert to MV3 object form |

## Implemented Re-Engineering

- Rebuilt the manifest as MV3.
- Added an extension service worker entry.
- Rebuilt background behavior in an MV3-compatible runtime module.
- Replaced direct popup-to-background object access with message-based commands.
- Replaced long-lived background memory assumptions with storage-backed runtime helpers.
- Migrated dynamic script injection to `chrome.scripting.executeScript()`.
- Migrated action APIs and resource declarations to their MV3 forms.
- Kept the original content-script selection, page adjustment, restore, iframe, video, bookmark, and saved-size behavior model.

## Verification Focus

The most important workflows to verify are:

- Select a page region and move the tab into a popup window.
- Restore the tab to the original window.
- Open an entire tab as a popup window.
- Refresh or navigate while extension state is active.
- Use saved regions, bookmarks, and saved window sizes.
- Test iframe and video pages where possible.
- Confirm restricted Chrome pages fail gracefully.

## Conclusion

The correct upgrade path was reverse engineering first, then re-engineering. The critical change was replacing the implicit MV2 background-page object model with an explicit MV3 service worker, message protocol, and storage-backed state model while preserving the extension's visible user behavior.
