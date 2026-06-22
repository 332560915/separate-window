# MV2 到 MV3 迁移说明

English documentation: [migration-notes.md](migration-notes.md).

## 目标

通过围绕 Manifest V3 约束重建扩展，解决 `Separate Window` 在新版 Chrome 中的兼容性问题，同时保留原有行为模型。

## 原始行为模型

扩展不会把选中的页面元素复制到新文档中。它的核心行为是：

1. 用户通过 content script 选择一个页面元素。
2. Content script 隐藏或调整周围页面 DOM，让选中区域保持可见。
3. 后台逻辑通过 `chrome.windows.create({ tabId, type: 'popup' })` 把当前标签页移动到 Chrome popup 窗口。
4. 扩展记录原窗口、popup 窗口、selector、frame、书签和尺寸状态，以便恢复或重新打开。

保留这个模型比做大范围 API 名称替换更重要。

## 关键 MV3 约束

- MV3 使用 extension service worker 替代持久后台页。
- Service worker 没有 DOM、没有 `window`，并且空闲时可能被停止。
- 长生命周期后台内存状态不可靠，必须持久化或可重建。
- Popup 页面不能使用 `chrome.extension.getBackgroundPage()` 访问后台对象。
- 脚本注入使用 `chrome.scripting.executeScript()`，不再使用 `chrome.tabs.executeScript()`。
- `web_accessible_resources` 必须使用 `resources` 和 `matches` 声明资源组。

## 已实施改造

### Manifest

- 将 `manifest_version` 改为 `3`。
- 将 `browser_action` 改为 `action`。
- 将 `background.scripts` 和 `persistent: true` 改为 `background.service_worker`。
- 将 URL host 访问迁移到 `host_permissions`。
- 添加 `scripting` 权限用于 frame 脚本注入。
- 将 `web_accessible_resources` 转换为 MV3 对象格式。

### 后台运行时

- 新增 `js/service_worker.js` 作为 MV3 service worker 入口。
- 新增 `js/mv3_background.js` 作为重建后的后台实现。
- 用 storage-backed runtime helper 替代原有后台页共享全局对象。
- 在顶层注册扩展事件，适配 service worker 启动规则。
- 将 context menu 注册改为幂等逻辑。

### Popup 通信

- 移除直接访问后台页的实现。
- 将 popup 调用改为 `chrome.runtime.sendMessage({ scope: 'popup', cmd, arg })`。
- Service worker 为设置、历史记录、保存尺寸和用户命令提供显式消息处理。

### 脚本注入与 Content Script

- 将 `chrome.tabs.executeScript()` 替换为 `chrome.scripting.executeScript()`。
- 保留原 content script 对页面选择、DOM 调整、视频控制、iframe 处理和恢复消息的行为模型。
- 将扩展资源 URL 访问替换为 `chrome.runtime.getURL()`。

## 已知注意事项

- MV3 service worker 仍可能在事件之间休眠，运行时状态必须持续按可恢复状态处理。
- 受限 Chrome 页面、Chrome Web Store 页面、本地文件或特殊 frame/安全策略页面上的扩展 API 行为可能不同。
- 公开发布和再分发需要先确认上游许可证或授权范围。
