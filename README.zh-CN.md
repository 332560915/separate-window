# Separate Window MV3

这是 `Separate Window` Chrome 扩展的 Manifest V3 兼容改造工程。它保留原扩展的核心行为模型，并提供可以在 Chrome 开发者模式加载的 MV3 源码。

English documentation: [README.md](README.md).

## 当前状态

- 可加载扩展源码位于 `extension/`。
- MV3 改造保留原扩展行为模型，并已手工测试核心工作流。
- 自动验证脚本覆盖 manifest、资源引用、MV2 API 残留和关键 JS 语法检查。
- 打包脚本会基于可加载扩展源码生成 zip 包。

## 目录说明

```text
extension/                 可直接在 Chrome 开发者模式加载的扩展源码
docs/                      逆向工程、迁移说明、验证记录、发布检查清单
scripts/                   验证和打包脚本
dist/                      打包产物，Git 忽略
```

## 本地加载

1. 打开 Chrome 的 `chrome://extensions`。
2. 开启右上角“开发者模式”。
3. 点击“加载已解压的扩展程序”。
4. 选择本仓库下的 `extension/` 目录。
5. 在普通网页上测试：点击扩展图标，选择页面区域，弹出独立窗口，再测试返回、刷新、视频、书签和窗口尺寸保存等链路。

## 自动验证

```bash
npm run verify
```

验证内容包括：

- `manifest_version` 必须为 3。
- `background.service_worker`、`action`、`host_permissions`、`scripting` 权限存在。
- `web_accessible_resources` 使用 MV3 对象格式。
- manifest 中引用的 JS、CSS、图片和 popup 文件必须存在。
- 扫描高风险 MV2 残留：`chrome.extension`、`getBackgroundPage()`、`chrome.browserAction`、`chrome.tabs.executeScript`、`persistent: true` 等。
- 对 `service_worker.js`、`mv3_background.js`、`popup.js`、`communication.js` 做语法检查。

## 打包

```bash
npm run package
```

打包前会自动执行验证。通过后生成：

```text
dist/sepwin-mv3-0.9.6.zip
```

打包命令会先验证扩展，再生成 `dist/sepwin-mv3-0.9.6.zip`。该 zip 包含与 `extension/` 相同的可加载扩展文件。

本仓库不是官方 Chrome Web Store 页面。再分发修改版本前请先阅读 [NOTICE.zh-CN.md](NOTICE.zh-CN.md)。

## 关键改造说明

这次升级按“先逆向工程，再再工程”的方式完成，不是机械替换 API：

- MV2 长驻后台页改为 MV3 extension service worker。
- 原后台共享内存状态改为 storage-backed runtime state。
- popup 不再通过 `getBackgroundPage()` 访问后台对象，改为显式消息协议。
- `tabs.executeScript()` 迁移为 `scripting.executeScript()`。
- `browser_action` 迁移为 `action`。
- `web_accessible_resources` 改为 MV3 对象声明。
- 保留原插件“移动当前 tab 到 popup window，并由 content script 隐藏非目标区域”的核心行为模型。

详细过程见 [docs/reverse-engineering.zh-CN.md](docs/reverse-engineering.zh-CN.md) 和 [docs/migration-notes.zh-CN.md](docs/migration-notes.zh-CN.md)。

## 文档

- [迁移说明](docs/migration-notes.zh-CN.md)
- [验证记录](docs/verification.zh-CN.md)
- [发布检查清单](docs/release-checklist.zh-CN.md)
- [逆向工程报告](docs/reverse-engineering.zh-CN.md)
- [变更日志](CHANGELOG.zh-CN.md)
- [授权提醒](NOTICE.zh-CN.md)

## 授权提醒

本仓库未包含原扩展的上游许可证文件。再分发本兼容改造版本前，请先确认原扩展许可证或授权范围。详见 [NOTICE.zh-CN.md](NOTICE.zh-CN.md)。
