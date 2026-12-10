/* ----------  本地持久化（localStorage）：每页记住自己的 n 与进度 ---------- */

const PERSIST_KEY = 'fib:state';

/** 把值夹到 [min, max] 内，恢复取值/进度时防止越界 */
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** 读取整份持久化数据；隐私模式 / 被禁用时退回空对象 */
function readStore() {
  try {
    const raw = localStorage.getItem(PERSIST_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

/** 读取某个命名空间（d1/d2/d3）下的字段对象；不存在返回 {} */
function loadPersist(key) {
  return readStore()[key] || {};
}

/** 把 patch 合并进某个命名空间并写回；写入失败静默，不影响演示 */
function savePersist(key, patch) {
  try {
    const store = readStore();
    store[key] = Object.assign(store[key] || {}, patch);
    localStorage.setItem(PERSIST_KEY, JSON.stringify(store));
  } catch (e) {
    /* 无痕窗口等场景下 localStorage 不可写，忽略即可 */
  }
}