/* ----------  步进播放器（d1 步进推演 / d2 操作判定） ---------- */

/**
 * 步进播放器：只管「第几步 + 定时器」，画面怎么画交给 onStep。
 * 开题说明把「播放控件」列为三页可复用的部分，所以状态机放这里；
 * d3 是参数探索型（拖滑块），不需要它。
 *
 * @param {object}   opts
 * @param {number}   [opts.total]       步骤总数，之后可用 load() 换
 * @param {number}   [opts.interval]    播放时每步停留毫秒（只影响节奏，不影响结果）
 * @param {Function} [opts.onStep]      (index, total) => void，每换一步调用
 * @param {Function} [opts.onPlayState] (playing) => void，播放状态变化时调用
 */
function createPlayer({ total = 0, interval = 800, onStep, onPlayState } = {}) {
  let index = 0;
  let timer = null;

  const emit = () => {
    onStep?.(index, total);
    onPlayState?.(timer !== null);
  };

  const player = {
    get index() { return index; },
    get total() { return total; },

    /** 换一批步骤：停播、回到第 1 步 */
    load(n) {
      clearInterval(timer);
      timer = null;
      total = n;
      index = 0;
      emit();
      return player;
    },

    /** 跳到第 i 步，越界自动夹到首尾 */
    goTo(i) {
      index = Math.max(0, Math.min(i, total - 1));
      emit();
    },

    next() { player.goTo(index + 1); },
    prev() { player.goTo(index - 1); },

    pause() {
      clearInterval(timer);
      timer = null;
      emit();
    },

    /** 播放：到最后一步自动停；已在末尾则从头放 */
    play() {
      if (total < 2) return;
      if (index >= total - 1) player.goTo(0);
      clearInterval(timer);
      timer = setInterval(() => {
        if (index >= total - 1) return player.pause();
        player.goTo(index + 1);
      }, interval);
      emit();
    },

    toggle() { timer ? player.pause() : player.play(); },
  };

  return player;
}