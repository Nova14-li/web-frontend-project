/* ---------- 播放器、换 n、回到上一题（d2 独有） ---------- */

const player = createPlayer({ onStep: renderStep });

/**
 * 回到「还没开始」：停在第一步，把「开始演示」按钮亮出来。
 * 「重新开始」与换 n 都会回到这个状态——否则改个参数就悄悄跑起来，人会漏掉开头。
 */
function armStart(hint) {
  started = false;
  stopAuto();
  el.startBtn.hidden = false;
  el.startBtn.disabled = false;
  if (hint) el.status.textContent = hint; // 按钮换位置后，得有一句话说明下一步该按它
}

function startDemo() {
  if (started) return;
  started = true;
  el.startBtn.hidden = true;    // 已经开演，按钮让位给其它控件
  const step = steps[player.index];
  if (step && !step.ask && player.index < steps.length - 1) scheduleAuto();
}

function rebuild(n, { hint = false } = {}) {
  currentN = n;
  el.paramInput.value = n;
  savePersist('d2', { n });
  const trace = buildTrace(n);
  steps = trace.steps;
  returns = trace.returns;
  askTotal = steps.filter((s) => s.ask).length;
  streak = 0;
  wrongCount = 0;
  updateScore();
  hideCounterExample();
  el.status.textContent = '';
  started = false;             // 先落闸再 load，免得 load 触发的那次渲染顺势排上自动推进
  player.load(steps.length);   // 回到第 1 步
  armStart(hint ? data.start.again : '');
  if (!el.replayPanel.hidden) drawReplay(); // 面板开着就跟着重画
}

/** 回到上一次判定：这一页的「回退」单位是一道题，不是一步 */
function goPrevAsk() {
  for (let i = player.index - 1; i >= 0; i -= 1) {
    if (steps[i].ask) { player.goTo(i); return; }
  }
}