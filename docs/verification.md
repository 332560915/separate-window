# Verification Record

Chinese version: [verification.zh-CN.md](verification.zh-CN.md).

## Scope

This record covers the MV3 extension source under `extension/`.

Only the extension source in this repository is in scope. Upstream MV2 source material and exploratory migration artifacts are not included.

## Automated Verification

Run from the repository root:

```bash
npm run verify
```

The script checks:

- Manifest is MV3.
- Service worker, action, host permissions, scripting permission, and MV3 `web_accessible_resources` are present.
- Manifest file references exist.
- High-risk MV2 API residuals are absent.
- Key JavaScript files pass `node --check` syntax validation.
- Chrome Web Store `_metadata` is absent from the extension source.

## Packaging Verification

Run from the repository root:

```bash
npm run package
```

The script runs verification first and then creates:

```text
dist/sepwin-mv3-0.9.6.zip
```

The script prints the SHA-256 digest of the generated zip.

## Manual Chrome Verification

Manual loading procedure:

1. Open `chrome://extensions`.
2. Enable Developer mode.
3. Load unpacked extension from `extension/`.
4. Confirm the service worker starts without diagnostics.
5. Test the browser action popup on a normal HTTP/HTTPS page.

Recommended manual behavior checklist:

- Select a page region and open it in a separate popup window.
- Restore the tab to the original window.
- Refresh or navigate while the extension state is active.
- Test iframe/video pages where applicable.
- Save and reuse a window size.
- Save/open bookmark history.
- Confirm restricted Chrome pages fail gracefully.

## Manual Test Status

The core workflows have been manually tested on this MV3 source tree.

## Verification Facts

The MV3 source has passed these checks:

- `node --check` for `service_worker.js`, `mv3_background.js`, `popup.js`, and `communication.js`.
- Manifest reference validation.
- MV2 API residual scan.
- Chrome loading check with an extension service worker target detected and no diagnostics/errors observed during the test run.
