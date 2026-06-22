/**
 * Separate Window MV3 后台能力实现。
 * by AI.Coding
 */

const RuntimeTabs = {
    key: 'sepwinRuntimeTabs',
    store: chrome.storage.session || chrome.storage.local,

    /** 读取运行时状态；service worker 重启后仍可恢复 tab 映射。 */
    async _read() {
        const data = await this.store.get(this.key);
        return data[this.key] || { tabs: {}, updateTabs: [] };
    },

    /** 写入运行时状态；所有窗口迁移状态都以 storage 为准。 */
    async _write(state) {
        await this.store.set({ [this.key]: state });
    },

    /** 添加被分离的 tab 与原窗口关系。 */
    async add(tabId, selector, winId) {
        const state = await this._read();
        state.tabs[String(tabId)] = { tabId, selector, winId, dupId: 0, newWinId: 0 };
        await this._write(state);
    },

    /** 读取指定 tab 的运行时记录。 */
    async get(tabId) {
        const state = await this._read();
        return state.tabs[String(tabId)];
    },

    /** 判断指定 tab 是否已经处于分离状态。 */
    async has(tabId) {
        return Boolean(await this.get(tabId));
    },

    /** 更新指定 tab 的单个属性。 */
    async setProp(tabId, name, value) {
        const state = await this._read();
        const item = state.tabs[String(tabId)];
        if (item) {
            item[name] = value;
            await this._write(state);
        }
    },

    /** 删除指定 tab 的运行时记录。 */
    async remove(tabId) {
        const state = await this._read();
        delete state.tabs[String(tabId)];
        state.updateTabs = state.updateTabs.filter((id) => id !== tabId);
        await this._write(state);
    },

    /** 按复制 tabId 查找原始分离记录。 */
    async findDuplicate(dupId) {
        const state = await this._read();
        return Object.values(state.tabs).find((item) => item.dupId === dupId);
    },

    /** 按 popup windowId 查找分离记录。 */
    async findNewWindow(winId) {
        const state = await this._read();
        return Object.values(state.tabs).find((item) => item.newWinId === winId);
    },

    /** 标记整页分离 tab 在刷新后需要重新套用页面改造。 */
    async addUpdateTab(tabId) {
        const state = await this._read();
        if (!state.updateTabs.includes(tabId)) state.updateTabs.push(tabId);
        await this._write(state);
    },

    /** 消费整页刷新恢复标记。 */
    async consumeUpdateTab(tabId) {
        const state = await this._read();
        const exists = state.updateTabs.includes(tabId);
        state.updateTabs = state.updateTabs.filter((id) => id !== tabId);
        await this._write(state);
        return exists;
    }
};

const SettingsStore = {
    defaults: {
        isDuplicate: false,
        isCopy: false,
        isFocus: true,
        position: { left: 0, top: 0, auto: 1 },
        size: { width: 'Auto', height: 'Auto' },
        showAdvSettings: false,
        hideAllIcon: false
    },

    /** 读取用户设置；缺失字段使用默认值补齐。 */
    async get() {
        const itemsObj = await callStorage('getSetting');
        const saved = itemsObj && itemsObj.settings && itemsObj.settings.cfg ? itemsObj.settings.cfg : {};
        return mergeSettings(saved);
    },

    /** 保存用户设置；沿用原 storage.js 的 settings 数据结构。 */
    async save(cfg) {
        const merged = mergeSettings(cfg || {});
        saveStorage('saveSetting', { cfg: merged });
        return merged;
    }
};

const BookmarksApi = {
    anchor: '#sepwin=',

    /** 创建或复用插件书签目录。 */
    async _folderId() {
        const folderName = chrome.i18n.getMessage('folderBookMarks');
        const result = await chrome.bookmarks.search({ title: folderName });
        if (result.length > 0) return String(result[0].id);
        const newFolder = await chrome.bookmarks.create({ parentId: '1', title: folderName });
        return String(newFolder.id);
    },

    /** 添加当前分离区域书签。 */
    async add(tab, url) {
        const parentId = await this._folderId();
        const result = await chrome.bookmarks.search({ title: tab.title, url });
        if (result.length === 0) await chrome.bookmarks.create({ parentId, title: tab.title, url });
        sendToTab(tab.id, { cmd: 'isBookmark', arg: true });
    },

    /** 删除当前分离区域书签。 */
    async remove(tab, url) {
        const result = await chrome.bookmarks.search({ url });
        if (result.length > 0) {
            await chrome.bookmarks.remove(result[0].id);
            sendToTab(tab.id, { cmd: 'isBookmark', arg: false });
        }
    },

    /** 检查当前分离区域是否已经收藏。 */
    async check(tab, url) {
        const result = await chrome.bookmarks.search({ url });
        sendToTab(tab.id, { cmd: 'isBookmark', arg: result.length > 0 });
    }
};

const WindowManager = {
    /** 移动 tab 并激活；用于从 popup window 返回普通窗口。 */
    async moveTab(tabId, winId, index) {
        try {
            const tab = await chrome.tabs.move(tabId, { windowId: winId, index });
            await chrome.tabs.update(tab.id, { active: true });
        } catch (error) {
            console.warn('moveTab failed', error);
        }
    },

    /** 创建独立 popup window，并记录可恢复状态。 */
    async createPop(tabId, size, savedWindowSize) {
        const tab = await chrome.tabs.get(tabId);
        const cfg = await SettingsStore.get();
        const sourceWindow = await chrome.windows.get(tab.windowId, {});

        if (cfg.isDuplicate && sourceWindow.type === 'normal' && tab.url.indexOf('#sepwin') === -1) {
            const dupTab = await chrome.tabs.duplicate(tabId);
            await RuntimeTabs.setProp(tabId, 'dupId', dupTab.id);
        }

        if (sourceWindow.type !== 'popup') {
            const sourceTabs = await chrome.tabs.query({ windowId: sourceWindow.id });
            if (sourceTabs.length === 1) {
                await chrome.windows.create({
                    top: sourceWindow.top,
                    left: sourceWindow.left,
                    width: sourceWindow.width,
                    height: sourceWindow.height,
                    focused: !cfg.isFocus,
                    incognito: sourceWindow.incognito
                });
            }

            const geometry = computePopupGeometry(cfg, size || {}, savedWindowSize);
            const createData = {
                tabId,
                width: geometry.width,
                height: geometry.height,
                focused: cfg.isFocus,
                type: 'popup',
                incognito: sourceWindow.incognito
            };
            // Chrome 对窗口位置参数要求是整数；自动定位时不要传 null。
            if (geometry.left !== null) createData.left = geometry.left;
            if (geometry.top !== null) createData.top = geometry.top;
            const popupWindow = await chrome.windows.create(createData);
            await RuntimeTabs.setProp(tabId, 'newWinId', popupWindow.id);
            sendToTab(tabId, { cmd: 'modifyURL', arg: false });
        }
    },

    /** 如果当前 tab 位于 popup window，则恢复到普通窗口。 */
    async checkTab(tab) {
        const win = await chrome.windows.get(tab.windowId, {});
        if (win.type === 'popup') await this.restoreTab(tab, false);
    },

    /** 将分离 tab 放回原窗口；原窗口不存在时创建或复用普通窗口。 */
    async restoreTab(tab, unload) {
        const cfg = await SettingsStore.get();
        const prop = await RuntimeTabs.get(tab.id) || { tabId: tab.id, winId: -1, dupId: 0 };
        const incognito = tab.incognito;

        try {
            const sourceWindow = await chrome.windows.get(prop.winId, {});
            if (cfg.isDuplicate && !cfg.isCopy && !unload) {
                let pos = -1;
                try {
                    const dupTab = await chrome.tabs.get(prop.dupId);
                    pos = dupTab.index;
                    await chrome.tabs.remove(prop.dupId);
                } catch (error) {
                    pos = -1;
                }
                await this.moveTab(prop.tabId, sourceWindow.id, pos);
            } else {
                await this.moveTab(prop.tabId, sourceWindow.id, -1);
            }
        } catch (error) {
            const allWin = await chrome.windows.getAll({ windowTypes: ['normal'] });
            const targetWin = allWin.find((win) => win.incognito === incognito);
            if (targetWin) {
                await this.moveTab(prop.tabId, targetWin.id, -1);
            } else {
                await chrome.windows.create({
                    tabId: prop.tabId,
                    focused: true,
                    type: 'normal',
                    state: 'maximized',
                    incognito
                });
            }
        }

        await RuntimeTabs.remove(tab.id);
    }
};

const ContentCommands = {
    /** content script 请求分离当前选择区域。 */
    async apply(arg, tab) {
        if (!(await RuntimeTabs.has(tab.id))) {
            await RuntimeTabs.add(tab.id, arg.selector, tab.windowId);
            const sizeText = await callStorage('getSize', tab.url, arg.selector);
            const savedWindowSize = sizeText ? JSON.parse(sizeText) : null;
            await WindowManager.createPop(tab.id, arg.size, savedWindowSize);
            saveStorage('addItem', tab.url, arg.selector, '');
        }
    },

    /** 最小化当前 popup window。 */
    async minimizeWin(arg, tab) {
        await chrome.windows.update(tab.windowId, { focused: false });
    },

    /** 恢复并聚焦当前 popup window。 */
    async restoreWin(arg, tab) {
        await chrome.windows.update(tab.windowId, { focused: true, state: 'normal' });
    },

    /** 保存历史区域单个属性。 */
    async saveProp(arg, tab) {
        saveStorage('saveProp', tab.url, arg.index, arg.prop);
    },

    /** 保存当前分离区域的新 selector。 */
    async saveSelector(arg, tab) {
        const current = await RuntimeTabs.get(tab.id);
        if (!current) return;
        const selectors = await callStorage('getAllSelectors', tab.url);
        if (!selectors) return;
        const index = selectors.indexOf(current.selector);
        if (index > -1) {
            saveStorage('saveProp', tab.url, index, arg.prop);
            await RuntimeTabs.setProp(tab.id, arg.prop.name === 'css' ? 'selector' : arg.prop.name, arg.prop.value);
        }
    },

    /** 保存当前分离窗口大小。 */
    async saveSize(arg, tab) {
        const current = await RuntimeTabs.get(tab.id);
        if (!current) return;
        const selectors = await callStorage('getAllSelectors', tab.url);
        if (!selectors) return;
        const index = selectors.indexOf(current.selector);
        if (index > -1) saveStorage('saveProp', tab.url, index, arg.prop);
    },

    /** 截取当前可见区域并交给 content script 下载。 */
    async printScr(arg, tab) {
        const srcUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
        sendToTab(tab.id, { cmd: 'saveImage', arg: { data: srcUrl } });
    },

    /** 从历史记录恢复一个选择区域。 */
    async fromHistory(arg, tab) {
        const item = await callStorage('getItem', tab.url, arg.index ?? arg);
        sendToTab(tab.id, { cmd: 'apply', arg: item.selector });
    },

    /** 向页面刷新可显示的历史区域图标。 */
    async getItems(arg, tab) {
        const icons = await callStorage('getShowItems', tab.url);
        const cfg = await SettingsStore.get();
        sendToTab(tab.id, { cmd: 'setItems', arg: { icons, hideIcons: cfg.hideAllIcon } });
    },

    /** 检查并恢复 popup tab。 */
    async checkTab(arg, tab) {
        await WindowManager.checkTab(tab);
    },

    /** 用户主动返回原窗口。 */
    async cancel(arg, tab) {
        await WindowManager.restoreTab(tab, false);
        await this.getItems('', tab);
    },

    /** 标记页面刷新后需要重新套用整页模式。 */
    async updatePage(arg, tab) {
        await RuntimeTabs.addUpdateTab(tab.id);
    },

    /** 页面卸载时尝试恢复 tab。 */
    async unloadPage(arg, tab) {
        await WindowManager.restoreTab(tab, true);
        await this.getItems('', tab);
    },

    /** 添加书签。 */
    async addBookmark(arg, tab) {
        await BookmarksApi.add(tab, arg.url);
    },

    /** 删除书签。 */
    async delBookmark(arg, tab) {
        await BookmarksApi.remove(tab, arg.url);
    },

    /** 检查书签状态。 */
    async checkBookmark(arg, tab) {
        await BookmarksApi.check(tab, arg.url);
    },

    /** 检查当前 selector 是否保存过窗口大小。 */
    async checkSaveSize(arg, tab) {
        const size = await callStorage('getSize', tab.url, arg.selector);
        sendToTab(tab.id, { cmd: 'isSavedSize', arg: Boolean(size) });
    },

    /** 向匹配 frame 注入播放器脚本。 */
    async loadPlayer(arg, tab) {
        const frames = await chrome.webNavigation.getAllFrames({ tabId: tab.id });
        const frame = frames.find((item) => item.url === arg.href);
        if (frame) await injectFile(tab.id, frame.frameId, 'js/player.js');
    },

    /** 向可访问 iframe 注入 iframe 协调脚本。 */
    async loadToFrame(arg, tab) {
        const frames = await chrome.webNavigation.getAllFrames({ tabId: tab.id });
        await Promise.all(frames
            .filter((frame) => frame.parentFrameId > -1 && frame.url.indexOf('about:') === -1 && !frame.errorOccurred)
            .map((frame) => injectFile(tab.id, frame.frameId, 'js/iframe.js')));
    },

    /** duplicate tab 加载完成后恢复对应 selector。 */
    async isDuplicate(arg, tab) {
        const item = await RuntimeTabs.findDuplicate(tab.id);
        if (item) sendToTab(tab.id, { cmd: 'duplicate', arg: { selector: item.selector } });
    }
};

const PopupCommands = {
    /** popup 读取设置。 */
    async getSettings() {
        return { cfg: await SettingsStore.get() };
    },

    /** popup 保存设置，并按需刷新页面图标。 */
    async saveSettings(arg) {
        const cfg = await SettingsStore.save(arg.cfg);
        if (arg.tabId) {
            sendToTab(arg.tabId, { cmd: cfg.hideAllIcon ? 'hideAllIcons' : 'refreshIcon', arg: {} });
        }
        return { cfg };
    },

    /** popup 读取当前站点历史区域。 */
    async getHistory(arg) {
        return { items: await callStorage('getItems', arg.url) };
    },

    /** popup 删除历史区域。 */
    async deleteHistory(arg) {
        await callStorage('delItem', arg.url, arg.index);
        if (arg.tabId) sendToTab(arg.tabId, { cmd: 'refreshIcon', arg: {} });
        return { ok: true };
    },

    /** popup 切换历史区域图标显示。 */
    async setHistoryIcon(arg) {
        saveStorage('saveProp', arg.url, arg.index, { name: 'icon', value: arg.checked });
        if (arg.tabId) sendToTab(arg.tabId, { cmd: 'refreshIcon', arg: {} });
        return { ok: true };
    },

    /** popup 打开历史区域。 */
    async openHistory(arg) {
        const item = await callStorage('getItem', arg.url, arg.index);
        sendToTab(arg.tabId, { cmd: 'apply', arg: item.selector });
        return { ok: true };
    },

    /** popup 悬停预览历史区域。 */
    async previewHistory(arg) {
        const item = await callStorage('getItem', arg.url, arg.index);
        sendToTab(arg.tabId, { cmd: 'switchOn', arg: { css: item.selector } });
        return { ok: true };
    }
};

/** 合并默认设置，避免旧版本 storage 缺字段导致逻辑异常。 */
function mergeSettings(saved) {
    const defaults = JSON.parse(JSON.stringify(SettingsStore.defaults));
    const merged = Object.assign(defaults, saved || {});
    merged.position = Object.assign(defaults.position, saved && saved.position ? saved.position : {});
    merged.size = Object.assign(defaults.size, saved && saved.size ? saved.size : {});
    return merged;
}

/** 将原 callback 风格 Storage 包装为 Promise。 */
function callStorage(method, ...args) {
    return new Promise((resolve) => {
        Storage[method](...args, resolve);
    });
}

/** 调用原 Storage 的写入方法；这些方法没有 callback，不能包装成等待型 Promise。 */
function saveStorage(method, ...args) {
    Storage[method](...args);
}

/** 根据用户设置和元素尺寸计算 popup window 几何信息。 */
function computePopupGeometry(cfg, size, savedWindowSize) {
    let left = null;
    let top = null;
    let width = size.width > 150 ? size.width : 150;
    let height = size.height > 150 ? size.height : 150;
    const aspect = width / height;

    if (cfg.size.width !== 'Auto') {
        width = Math.round(Number(cfg.size.width));
        if (cfg.size.height === 'Auto' && !size.entireTab) height = Math.round(width / aspect);
    }
    if (cfg.size.height !== 'Auto') {
        height = Math.round(Number(cfg.size.height));
        if (cfg.size.width === 'Auto' && !size.entireTab) width = Math.round(height * aspect);
    }
    if (!cfg.position.auto) {
        left = size.avLeft;
        top = size.avTop;
        if (!cfg.position.left) left += size.avWidth - width;
        if (!cfg.position.top) top += size.avHeight - height;
        left = Math.round(left);
        top = Math.round(top);
    }
    if (savedWindowSize) {
        left = savedWindowSize.left;
        top = savedWindowSize.top;
        width = savedWindowSize.width;
        height = savedWindowSize.height;
    }
    return { left, top, width, height };
}

/** 使用 MV3 scripting API 按 frame 注入扩展包内脚本。 */
async function injectFile(tabId, frameId, file) {
    try {
        await chrome.scripting.executeScript({
            target: { tabId, frameIds: [frameId] },
            files: [file]
        });
    } catch (error) {
        console.warn('injectFile failed', file, frameId, error);
    }
}

/** 向 content script 发送命令，忽略不可注入页面上的连接错误。 */
function sendToTab(tabId, command) {
    chrome.tabs.sendMessage(tabId, command).catch(() => {});
}

/** 根据当前页面 URL 启用或禁用 action。 */
async function checkURL() {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tab = tabs[0];
    if (!tab || !tab.url) return;
    const isAllowed = tab.url.indexOf('https://chrome.') === -1 &&
        (tab.url.indexOf('http://') === 0 || tab.url.indexOf('https://') === 0 || tab.url.indexOf('chrome://newtab/') === 0);
    if (isAllowed) await chrome.action.enable(tab.id);
    else await chrome.action.disable(tab.id);
}

/** 切换右键菜单可用状态；菜单尚未创建时忽略错误。 */
async function toggleContextMenu(enabled) {
    try {
        await chrome.contextMenus.update('start', { enabled });
        await chrome.contextMenus.update('entireTab', { enabled });
        await chrome.contextMenus.update('back', { enabled: !enabled });
    } catch (error) {}
}

/** 幂等注册右键菜单，适配 service worker 多次启动。 */
async function registerContextMenus() {
    await chrome.contextMenus.removeAll();
    const contexts = ['page', 'frame', 'selection', 'link', 'editable', 'image', 'video', 'audio'];
    chrome.contextMenus.create({ id: 'sepwin', title: 'Separate Window', contexts });
    [
        ['start', 'txtButtonChooseOff'],
        ['entireTab', 'txtButtonPopTabOff'],
        ['back', 'PanelBack']
    ].forEach(([id, label]) => {
        chrome.contextMenus.create({ id, parentId: 'sepwin', title: chrome.i18n.getMessage(label), contexts });
    });
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    // 消息监听必须顶层同步注册；实际异步逻辑放入 Promise 链。
    (async () => {
        if (!request || !request.cmd) return { answer: false };
        if (sender && sender.tab && ContentCommands[request.cmd]) {
            await ContentCommands[request.cmd](request.arg || {}, sender.tab);
            return { answer: true };
        }
        if (request.scope === 'popup' && PopupCommands[request.cmd]) {
            return await PopupCommands[request.cmd](request.arg || {});
        }
        return { answer: false };
    })().then(sendResponse).catch((error) => {
        console.error('message failed', request && request.cmd, error);
        sendResponse({ answer: false, error: String(error && error.message ? error.message : error) });
    });
    return true;
});

chrome.tabs.onRemoved.addListener((tabId) => {
    RuntimeTabs.remove(tabId);
});

chrome.tabs.onUpdated.addListener((id, info, tab) => {
    (async () => {
        if (info.hasOwnProperty('url')) await checkURL();
        if (tab.status === 'complete' && await RuntimeTabs.consumeUpdateTab(tab.id)) {
            sendToTab(tab.id, { cmd: 'updateEntireTab' });
        }
    })();
});

chrome.tabs.onActivated.addListener(() => {
    checkURL();
});

chrome.windows.onFocusChanged.addListener((winId) => {
    (async () => {
        if (winId === chrome.windows.WINDOW_ID_NONE) return;
        const item = await RuntimeTabs.findNewWindow(winId);
        await toggleContextMenu(!item);
    })();
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (!tab || !tab.id) return;
    switch (info.menuItemId) {
        case 'start':
            sendToTab(tab.id, { cmd: 'start' });
            break;
        case 'back':
            sendToTab(tab.id, { cmd: 'cancel' });
            break;
        case 'entireTab':
            sendToTab(tab.id, { cmd: 'entireTab' });
            break;
        default:
            break;
    }
});

chrome.runtime.onInstalled.addListener(() => {
    registerContextMenus();
});

chrome.runtime.onStartup.addListener(() => {
    registerContextMenus();
});

registerContextMenus();
