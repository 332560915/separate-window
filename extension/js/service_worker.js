/**
 * Separate Window MV3 后台入口。
 * by AI.Coding
 */

// 在 service worker 顶层同步加载后台能力，确保事件监听不会错过唤醒事件。
importScripts('storage.js', 'mv3_background.js');
