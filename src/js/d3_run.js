/* ---------- 实测窗口：按固定速率推进，看进度条能走多少 ---------- */

const RUN_LIMIT = 1000; // 观察窗口 1 秒：跑不完就停，用已完成比例反推剩余时间

function resetRun() {
  if (run) cancelAnimationFrame(run.raf);
  run = null;
  el.runBtn.textContent = data.run.button;
  el.barFill.style.width = '0%';
  el.bar.setAttribute('aria-valuenow', '0');
  el.runCounter.textContent = '';
  el.runTime.textContent = '';
  el.runStatus.textContent = fill(data.run.idle, { rate: fmt(rate), n: currentN });
}

function stopRun() {
  if (!run) return;
  cancelAnimationFrame(run.raf);
  const elapsed = performance.now() - run.started;
  const done = Math.min(run.total, Math.floor((elapsed / 1000) * run.rate));
  const percent = run.total ? done / run.total : 1;
  run = null;
  el.runBtn.textContent = data.run.button;
  el.runStatus.textContent = fill(data.run.stopped, {
    percent: `${(percent * 100).toFixed(1)}%`,
    time: formatTime(elapsed / 1000),
  });
}

/**
 * 运行：按「每秒 rate 次」的节奏推进，计数器与进度条同步。
 * 没有真的去跑 700 万次递归——那会把主线程卡死、页面就不动了；
 * 这里改成一帧一帧地推进计数，节奏与现实换算用的是同一个假设。
 */
function startRun() {
  const total = CALLS[currentN];
  const started = performance.now();
  run = { total, rate, started, raf: 0 };
  el.runBtn.textContent = data.run.stop;
  el.runStatus.textContent = '';

  const tick = () => {
    if (!run) return;
    const elapsed = performance.now() - started;
    const done = Math.min(total, Math.floor((elapsed / 1000) * rate));
    const percent = total ? done / total : 1;

    el.barFill.style.width = `${(percent * 100).toFixed(2)}%`;
    el.bar.setAttribute('aria-valuenow', String(Math.round(percent * 100)));
    el.runCounter.textContent = fill(data.run.running, { done: fmt(done), total: fmt(total) });
    el.runTime.textContent = fill(data.run.elapsed, { time: formatTime(elapsed / 1000) });

    if (done >= total) {
      run = null;
      el.runBtn.textContent = data.run.button;
      el.runStatus.textContent = fill(data.run.done, { total: fmt(total), time: formatTime(elapsed / 1000) });
      return;
    }
    if (elapsed >= RUN_LIMIT) {
      // 观察窗口到点还没跑完：停在当场，用剩余次数反推还要多久
      const rest = (total - done) / rate;
      run = null;
      el.runBtn.textContent = data.run.button;
      el.runStatus.textContent = fill(data.run.timeout, {
        time: formatTime(elapsed / 1000),
        percent: `${(percent * 100).toFixed(1)}%`,
        rest: formatTime(rest),
      });
      return;
    }
    run.raf = requestAnimationFrame(tick);
  };
  run.raf = requestAnimationFrame(tick);
}