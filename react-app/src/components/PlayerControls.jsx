/* ---------- 播放控件（d1 步进推演 / d2 操作判定共用的步进控件语义） ----------
 * 由 d1.html 的控件栏 + d1.js 的 bindEvents 迁移而来。
 * 只渲染「重置 / 单步回退 / 播放 / 单步前进 + 计数」，外壳 .controls 由页面自行包裹。 */

export default function PlayerControls({
  playing,
  index,
  total,
  counter,
  onPlay,
  onPrev,
  onNext,
  onReset,
}) {
  return (
    <>
      <button type="button" onClick={onReset}>回到开头</button>
      <button type="button" onClick={onPrev} disabled={index === 0}>上一步</button>
      <button type="button" onClick={onPlay}>{playing ? '暂停' : '自动播放'}</button>
      <button type="button" onClick={onNext} disabled={index === total - 1}>下一步</button>
      <span className="counter">{counter}</span>
    </>
  );
}