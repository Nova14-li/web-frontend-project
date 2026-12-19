/* ---------- 数字与时间的格式化（d3 独有） ---------- */

export const fmt = (value) => value.toLocaleString('zh-CN');

/** 轴上用短标签：1万 / 100万，避免刻度把左侧挤爆 */
export const compact = (value) => {
  if (value >= 1e8) return `${value / 1e8}亿`;
  if (value >= 1e4) return `${value / 1e4}万`;
  return String(value);
};

/** 向上取整到 1 / 2 / 5 × 10^k 这类「好看」的数，用作线性纵轴上限 */
export const niceCeil = (value) => {
  const mag = Math.pow(10, Math.floor(Math.log10(value)));
  const unit = value / mag;
  const nice = unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 5 ? 5 : 10;
  return nice * mag;
};

/** 生成 0 到 top 的线性刻度数组 */
export const linearTicks = (top) => {
  const step = niceCeil(top / 7);
  const ticks = [];
  for (let v = 0; v < top - step / 2; v += step) ticks.push(v);
  ticks.push(top);
  return ticks;
};

/** 秒 → 人话；单位词来自 JSON，方便以后改文案 */
export function formatTime(seconds, units) {
  if (seconds < 0.001) return `不到 1 ${units.ms}`;
  if (seconds < 1) return `${(seconds * 1000).toFixed(seconds * 1000 < 10 ? 1 : 0)} ${units.ms}`;
  if (seconds < 60) return `${seconds.toFixed(2)} ${units.s}`;
  if (seconds < 3600) return `${(seconds / 60).toFixed(1)} ${units.min}`;
  if (seconds < 86400) return `${(seconds / 3600).toFixed(1)} ${units.hour}`;
  if (seconds < 31536000) return `${(seconds / 86400).toFixed(1)} ${units.day}`;
  return `${(seconds / 31536000).toFixed(1)} ${units.year}`;
}