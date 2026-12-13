const DATA_FILE = 'data/d2.json';
const DATA_URL = `../${DATA_FILE}`; // d2.html 在 src/，数据在 data/，故回退一层
const SVG_NS = 'http://www.w3.org/2000/svg';
// 程序自己往下跑时每步停留。620ms 时一屏还没看完就跳走了，改成 1.1 秒：
// 一个字看代码、一个字看栈，正好够。到 return 点仍然会停下等人作答。
const AUTO_MS = 1100;
const PACE_SEC = (AUTO_MS / 1000).toFixed(1);
// 两处调用点都在第 3 行：行内下划线与返回地址连线都指着这一行
const CALL_LINE = 3;

/** 一次性抓取页面要用到的元素 */
const el = {
  title: $('#title'),
  summary: $('#summary'),
  narration: $('#narration'),
  code: $('#code'),
  codeHint: $('#code-hint'),
  stack: $('#stack'),
  depth: $('#depth'),
  asm: $('#assembly'),
  asmHint: $('#asm-hint'),
  lines: $('#back-lines'),
  stage: $('#stage'),
  counter: $('#counter'),
  runFlag: $('#run-flag'),
  status: $('#status'),
  hint: $('#hint'),
  streak: $('#streak'),
  wrong: $('#wrong'),
  quiz: $('#quiz'),
  quizTopic: $('#quiz-topic'),
  quizCopy: $('#quiz-copy'),
  options: $('#options'),
  confirm: $('#confirm'),
  feedback: $('#quiz-feedback'),
  paramLabel: $('#param-label'),
  paramInput: $('#param-input'),
  hintToggle: $('#hint-toggle'),
  hintLabel: $('#hint-label'),
  startBtn: $('#start-btn'),
  restartBtn: $('#restart-btn'),
  backBtn: $('#back-btn'),
  replayBtn: $('#replay-btn'),
  replayPanel: $('#replay-panel'),
  replayBody: $('#replay-body'),
  replayHint: $('#replay-hint'),
  flyLayer: $('#fly-layer'),
};

let data = null;         // 整份 JSON
let steps = [];          // 当前 n 的步骤序列（含判定题步骤）
let returns = [];        // 每次「子帧 → 父帧」的返回事件，回溯路径回放用
let currentN = 3;
let streak = 0;          // 连对次数
let wrongCount = 0;      // 本题已错次数
let showHint = true;     // 是否显示返回地址（帧上的「↩」与指向代码的连线）
let quiz = null;         // 当前判定题状态：{ ask, answered, selected, tryCount }
let ceTimer = null;      // 反例的自动关闭定时器
let autoTimer = null;    // 「程序自己往下跑」的定时器
let started = false;     // 是否已按下「开始演示」：没按就一直停在第一步
let askTotal = 0;        // 当前 n 下共有多少次返回判定

const codePanel = createCodePanel(el.code);

/* ---------- 事件 ---------- */

function bindEvents() {
  el.startBtn.addEventListener('click', startDemo);
  el.restartBtn.addEventListener('click', () => rebuild(currentN, { hint: true }));
  el.backBtn.addEventListener('click', goPrevAsk);
  el.confirm.addEventListener('click', confirmAnswer);

  // 换 n：重新生成整条序列，计分归零
  el.paramInput.addEventListener('change', () => {
    const n = Number(el.paramInput.value);
    const { min, max } = data.param;
    if (!Number.isInteger(n) || n < min || n > max) {
      el.paramInput.value = currentN;
      el.status.textContent = `n 请填 ${min}–${max} 之间的整数。`;
      return;
    }
    rebuild(n, { hint: true });
  });

  // 提示开关：连线与帧上的「↩」一起收起，难度立刻上来
  el.hintToggle.addEventListener('change', () => {
    showHint = el.hintToggle.checked;
    renderStack(steps[player.index] ? steps[player.index].stack : [], steps[player.index] ? steps[player.index].ask : null);
    drawBackLines();
    el.status.textContent = showHint ? '' : data.hintToggle.off;
    savePersist('d2', { hint: showHint });
  });

  // 回溯路径：点一次展开、再点一次收起，按钮名称始终不变
  el.replayBtn.addEventListener('click', () => {
    if (el.replayPanel.hidden) {
      hideCounterExample();
      el.replayPanel.hidden = false;
      drawReplay();
      el.replayPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } else {
      el.replayPanel.hidden = true;
    }
  });

  // 窗口尺寸变了，连线的落点也跟着变
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(drawBackLines, 120);
  });
}

/* ---------- 启动 ---------- */

async function init() {
  try {
    data = await loadData(DATA_URL);
  } catch (err) {
    showLoadError(el.status, err, DATA_FILE);
    return;
  }

  el.title.textContent = data.title;
  el.summary.textContent = data.summary;
  el.codeHint.textContent = data.codeHint;
  el.asmHint.textContent = data.assembly.hint;
  el.replayHint.textContent = data.replay.hint;
  el.replayBtn.textContent = data.replay.button;
  el.hintLabel.textContent = data.hintToggle.label;
  el.startBtn.textContent = data.start.button;
  el.startBtn.title = fill(data.start.hint, { pace: PACE_SEC }); // 节奏说明收进 title，不占版面
  el.runFlag.textContent = data.start.running;
  el.runFlag.title = data.start.runningTitle; // 小标签只留「运行中」，细节放 title 里

  codePanel.render(data.code);
  renderParam({ label: el.paramLabel, input: el.paramInput, hint: el.hint }, data.param);
  bindEvents();

  const saved = loadPersist('d2');
  const startN = clamp(saved.n ?? data.param.default, data.param.min, data.param.max);
  rebuild(startN); // 按本页上次取的 n 生成序列（内部会把成绩归零）

  // 恢复上次的成绩、提示开关与进度
  streak = saved.streak ?? 0;
  wrongCount = Number.isFinite(saved.wrong) ? saved.wrong : 0;
  showHint = saved.hint ?? true;
  el.hintToggle.checked = showHint;
  updateScore();
  if (saved.step) player.goTo(clamp(saved.step, 0, steps.length - 1));

  // 字体换过之后代码行高会变，连线要按最终布局再量一次
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawBackLines);
}

init();