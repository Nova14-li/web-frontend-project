import { useCallback, useEffect, useRef, useState } from 'react';

/* ---------- 步进播放器（d1 步进推演 / d2 操作判定） ----------
 * 由 common_creatPlayer.js 的 createPlayer 状态机迁移为自定义 Hook。
 * 只管「第几步 + 定时器」，画面怎么画交给调用方（React 里交给渲染层）。
 * 用 ref 保存 index / total，避免定时器与回调里的闭包过期问题，
 * 等价于原版状态机里直接修改 let 变量的行为。 */

/**
 * @param {object}   opts
 * @param {number}   [opts.total]     步骤总数，之后可用 load() 换
 * @param {number}   [opts.interval]  播放时每步停留毫秒（只影响节奏，不影响结果）
 * @returns {{index:number, totalSteps:number, playing:boolean,
 *            load:Function, goTo:Function, next:Function, prev:Function,
 *            play:Function, pause:Function, toggle:Function}}
 */
export function usePlayer({ total = 0, interval = 800 } = {}) {
  const [index, setIndex] = useState(0);
  const [totalSteps, setTotalSteps] = useState(total);
  const [playing, setPlaying] = useState(false);

  const timerRef = useRef(null);
  const indexRef = useRef(0);
  const totalRef = useRef(total);

  /** 把下标夹到 [0, total-1]，同时同步 ref 与 state */
  const setIndexClamped = useCallback((i) => {
    const next = Math.max(0, Math.min(i, totalRef.current - 1));
    indexRef.current = next;
    setIndex(next);
  }, []);

  /** 停播：清定时器并复位播放状态 */
  const pause = useCallback(() => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setPlaying(false);
  }, []);

  /** 换一批步骤：停播、回到第 1 步 */
  const load = useCallback(
    (n) => {
      pause();
      totalRef.current = n;
      setTotalSteps(n);
      indexRef.current = 0;
      setIndex(0);
    },
    [pause],
  );

  /** 跳到第 i 步，越界自动夹到首尾 */
  const goTo = useCallback((i) => setIndexClamped(i), [setIndexClamped]);

  const next = useCallback(() => setIndexClamped(indexRef.current + 1), [setIndexClamped]);
  const prev = useCallback(() => setIndexClamped(indexRef.current - 1), [setIndexClamped]);

  /** 播放：到最后一步自动停；已在末尾则从头放 */
  const play = useCallback(() => {
    if (totalRef.current < 2) return;
    pause();
    if (indexRef.current >= totalRef.current - 1) setIndexClamped(0);
    timerRef.current = setInterval(() => {
      if (indexRef.current >= totalRef.current - 1) {
        pause();
        return;
      }
      setIndexClamped(indexRef.current + 1);
    }, interval);
    setPlaying(true);
  }, [interval, pause, setIndexClamped]);

  const toggle = useCallback(() => {
    if (timerRef.current !== null) pause();
    else play();
  }, [pause, play]);

  // 组件卸载时清理定时器
  useEffect(() => pause, [pause]);

  return { index, totalSteps, playing, load, goTo, next, prev, play, pause, toggle };
}