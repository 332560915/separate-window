# 逆向工程报告

English documentation: [reverse-engineering.md](reverse-engineering.md).

## 目标与范围

目标是解决 Chrome 停用 Manifest V2 后 `Separate Window` 扩展不再兼容的问题，同时保留原扩展的核心行为模型。本次工作先逆向分析 MV2 扩展，再对无法直接迁移的部分做再工程改造。

分析范围包括原 manifest、后台脚本、popup 脚本、content script、iframe/视频处理、存储设置、书签能力，以及 Chrome MV3 迁移要求。

## Chrome MV3 约束

本次升级涉及的 MV3 关键约束如下：

- MV2 长驻后台页被 extension service worker 替代。
- Service worker 没有 DOM 或 `window` 对象，并且空闲时可能被停止。
- 需要跨 worker 休眠保留的运行时状态不能只放在全局变量中。
- Popup 页面不能再通过 `chrome.extension.getBackgroundPage()` 直接访问后台对象。
- 动态脚本注入必须使用 `chrome.scripting.executeScript()`，不能继续使用 `chrome.tabs.executeScript()`。
- `browser_action` 被 `action` 替代。
- `web_accessible_resources` 必须使用 MV3 对象声明格式。
- 扩展代码必须随包发布，不能依赖远程托管 JavaScript。

这些约束说明，升级不是简单修改 manifest 版本号，而是需要重建后台运行时、状态模型、popup 通信和 frame 注入路径。

## 原始行为模型

Separate Window 并不是把选中的元素复制到一个新页面。它的核心行为是：

1. Popup 请求当前标签页进入元素选择状态。
2. Content script 让用户选择页面区域，并计算 selector 和窗口几何信息。
3. Content script 隐藏或调整周围 DOM，让选中区域保持可见。
4. 后台逻辑通过 `chrome.windows.create({ tabId, type: 'popup' })` 把当前标签页移动到 Chrome popup 窗口中。
5. 后台状态记录原窗口、popup 窗口、selector、复制标签页、书签状态和保存的尺寸，以便恢复或重新打开。

这个模型是用户实际感知到的扩展行为，因此改造时需要保留。

## 主要不兼容点

| 区域 | MV2 行为 | MV3 问题 | 再工程方向 |
|---|---|---|---|
| Manifest | `manifest_version: 2`、长驻后台页、`browser_action` | MV2 不再受支持 | 改为 MV3 manifest、service worker、`action`、host permissions 和 MV3 资源声明 |
| 后台状态 | 通过长生命周期全局变量共享 tab/window 跟踪状态 | Service worker 可能停止并丢失内存 | 使用 Chrome storage-backed helper 保存运行时状态 |
| Popup 通信 | Popup 通过 `getBackgroundPage()` 直接读取后台对象 | MV3 没有后台页面窗口 | 使用显式 `chrome.runtime.sendMessage()` 命令 |
| 脚本注入 | `chrome.tabs.executeScript()` | MV3 扩展不能继续使用该 API | 使用 `chrome.scripting.executeScript()` 并指定 tab/frame 目标 |
| iframe/视频路径 | 后台向 frame 注入辅助脚本 | 需要保留按 frame 注入的语义 | 保留 frame 发现逻辑，并通过 MV3 scripting API 注入 |
| 资源声明 | MV2 `web_accessible_resources` 数组 | MV3 要求声明 resources 和 matches | 转换为 MV3 对象格式 |

## 已实施的再工程改造

- 将 manifest 重建为 MV3。
- 新增 extension service worker 入口。
- 在 MV3 兼容的运行时模块中重建后台行为。
- 将 popup 直接访问后台对象改为基于消息的命令协议。
- 将长驻后台内存假设改为 storage-backed runtime helper。
- 将动态脚本注入迁移到 `chrome.scripting.executeScript()`。
- 将 action API 和资源声明迁移到 MV3 形式。
- 保留原有 content script 的区域选择、页面调整、恢复、iframe、视频、书签和窗口尺寸保存行为模型。

## 验证重点

需要重点验证的工作流包括：

- 选择页面区域，并把标签页移动到 popup 窗口。
- 把标签页恢复到原窗口。
- 将整个标签页作为 popup 窗口打开。
- 在扩展状态激活时刷新或跳转页面。
- 使用保存的区域、书签和窗口尺寸。
- 尽可能测试 iframe 和视频页面。
- 确认 Chrome 受限页面能够优雅失败。

## 结论

正确的升级路径是先逆向工程，再再工程。关键变化是把 MV2 隐含的后台页面对象模型，替换为 MV3 下明确的 service worker、消息协议和 storage-backed 状态模型，同时保留扩展对用户可见的核心行为。
