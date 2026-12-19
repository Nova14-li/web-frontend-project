/* ---------- 公共工具函数（由 common.js 迁移而来） ---------- */

/**
 * 用 async/await 读取 JSON。
 * 相比 .then 链，这里能用 try/catch 一次性兜住「网络错 / 404 / JSON 语法错」。
 * @param {string} url 数据地址
 * @returns {Promise<object>} 解析后的 JSON 对象
 */
export async function loadData(url) {
  const res = await fetch(url); // 请求；不写 .then
  if (!res.ok) throw new Error(`HTTP ${res.status}`); // fetch 不会因 404 抛错，必须自己判
  return res.json(); // 解析 JSON 也返回 Promise，直接 return
}

/** 把模板里的 {xxx} 换成实际数值；没提供的占位符原样保留，方便排查 */
export const fill = (tpl, vars) => tpl.replace(/\{(\w+)\}/g, (m, key) => (vars[key] ?? m));

/** 把值夹到 [min, max] 内，恢复取值/进度时防止越界 */
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));