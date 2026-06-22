# 发布检查清单

English documentation: [release-checklist.md](release-checklist.md).

## 源码树

- [ ] `extension/` 包含可加载的 Chrome 扩展源码。
- [ ] `dist/` 只包含生成的发布产物，并被 Git 忽略。
- [ ] `extension/` 中不存在 Chrome Web Store `_metadata` 目录。

## 验证

- [ ] 执行 `npm run verify`。
- [ ] 在 Chrome 开发者模式加载 `extension/`。
- [ ] 测试区域选择、popup 窗口、恢复、刷新/卸载、iframe/视频、书签和保存尺寸工作流。
- [ ] 执行 `npm run package`。
- [ ] 记录打包脚本输出的 zip SHA-256。

## GitHub Release

- [ ] 确认上游许可证或再分发授权。
- [ ] 查看 `NOTICE.zh-CN.md`，决定仓库是否可以公开。
- [ ] 创建 GitHub 仓库。
- [ ] 推送源码树。
- [ ] 为 `0.9.6` 创建 release。
- [ ] 如果再分发授权允许，附加 `dist/sepwin-mv3-0.9.6.zip`。

## Chrome Web Store 注意事项

- [ ] 准备隐私和权限说明。
- [ ] 确认所有权限都是必要的。
- [ ] 确认没有加载远程代码。
- [ ] 准备截图和商店介绍文本。
- [ ] 确认有权提交修改后的扩展。
