# 验证记录

English documentation: [verification.md](verification.md).

## 范围

本文记录 `extension/` 下 MV3 扩展源码的验证方式。

验证范围只包含本仓库中的扩展源码。上游 MV2 源材料和探索性迁移产物不包含在内。

## 自动验证

在仓库根目录执行：

```bash
npm run verify
```

脚本检查内容包括：

- Manifest 必须是 MV3。
- Service worker、action、host permissions、scripting 权限和 MV3 `web_accessible_resources` 必须存在。
- Manifest 引用的文件必须存在。
- 高风险 MV2 API 残留必须不存在。
- 关键 JavaScript 文件必须通过 `node --check` 语法检查。
- 扩展源码中不能包含 Chrome Web Store `_metadata` 目录。

## 打包验证

在仓库根目录执行：

```bash
npm run package
```

脚本会先执行自动验证，然后生成：

```text
dist/sepwin-mv3-0.9.6.zip
```

脚本会输出生成 zip 的 SHA-256 摘要。

## Chrome 手工验证

手工加载步骤：

1. 打开 `chrome://extensions`。
2. 开启开发者模式。
3. 从 `extension/` 加载已解压扩展。
4. 确认 service worker 启动后没有诊断错误。
5. 在普通 HTTP/HTTPS 页面上测试扩展图标 popup。

建议手工行为检查：

- 选择页面区域，并在独立 popup 窗口中打开。
- 将标签页恢复到原窗口。
- 在扩展状态激活时刷新或跳转。
- 在适用场景测试 iframe/视频页面。
- 保存并复用窗口尺寸。
- 保存并打开书签历史。
- 确认受限 Chrome 页面能够优雅失败。

## 手工测试状态

当前 MV3 源码已手工测试核心工作流。

## 验证事实

当前 MV3 源码已通过以下检查：

- `service_worker.js`、`mv3_background.js`、`popup.js` 和 `communication.js` 通过 `node --check`。
- Manifest 引用验证通过。
- MV2 API 残留扫描通过。
- Chrome 加载检查发现 extension service worker target，测试期间未观察到 diagnostics/errors。
