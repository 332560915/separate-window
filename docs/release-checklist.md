# Release Checklist

Chinese version: [release-checklist.zh-CN.md](release-checklist.zh-CN.md).

## Source Tree

- [ ] `extension/` contains the loadable Chrome extension source.
- [ ] `dist/` contains only generated release artifacts and is ignored by Git.
- [ ] No Chrome Web Store `_metadata` directory is present in `extension/`.

## Verification

- [ ] Run `npm run verify`.
- [ ] Load `extension/` in Chrome developer mode.
- [ ] Test select-region, popup-window, restore, refresh/unload, iframe/video, bookmark, and saved-size workflows.
- [ ] Run `npm run package`.
- [ ] Record the zip SHA-256 printed by the package script.

## GitHub Release

- [ ] Confirm upstream license or redistribution permission.
- [ ] Review `NOTICE.md` and decide whether the repository can be public.
- [ ] Create a GitHub repository.
- [ ] Push the source tree.
- [ ] Create a release for `0.9.6`.
- [ ] Attach `dist/sepwin-mv3-0.9.6.zip` if redistribution is permitted.

## Chrome Web Store Considerations

- [ ] Prepare privacy and permissions explanation.
- [ ] Confirm all permissions are necessary.
- [ ] Confirm no remote code is loaded.
- [ ] Prepare screenshots and store listing text.
- [ ] Confirm ownership and authorization to submit a modified extension.
