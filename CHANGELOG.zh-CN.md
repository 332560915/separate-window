# 变更日志

English documentation: [CHANGELOG.md](CHANGELOG.md).

## 0.9.6 - 2026-06-22

- 将扩展 manifest 从 MV2 迁移到 MV3。
- 将持久后台页替换为 extension service worker。
- 围绕 Chrome storage 重建后台运行时状态，替代长生命周期全局变量。
- 将 popup 直接访问后台对象改为 runtime messaging。
- 将脚本注入迁移到 `chrome.scripting.executeScript`。
- 将 browser action API 迁移到 `chrome.action`。
- 将 `web_accessible_resources` 转换为 MV3 声明格式。
- 增加可加载扩展源码结构，包括 `extension/`、文档、验证脚本和打包脚本。
- 增加 `dist/sepwin-mv3-0.9.6.zip` 打包能力。

## 0.9.5 及更早版本

- 上游作者提供的原始 MV2 扩展版本不包含在本仓库中。
