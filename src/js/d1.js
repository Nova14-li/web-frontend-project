const DATA_FILE = 'data/d1.json';
const DATA_URL = `../${DATA_FILE}`; // d1.html 在 src/，数据在 data/，故回退一层
const PLAY_INTERVAL = 800;          // 播放时每步停留毫秒数，只影响节奏，不影响结果

/** 一次性抓取页面要用到的元素，避免在函数里反复查询 */
const el = {
  title: $('#title'),
  summary: $('#summary'),
  narration: $('#narration'),
  code: $('#code'),
  stack: $('#stack'),
  depth: $('#depth'),
  legend: $('#legend'),
  counter: $('#counter'),
  hint: $('#hint'),
  status: $('#status'),
  paramLabel: $('#param-label'),
  paramInput: $('#param-input'),
  playBtn: $('[data-act="play"]'),
  prevBtn: $('[data-act="prev"]'),
  nextBtn: $('[data-act="next"]'),
};

/** 运行期状态；步骤下标与定时器已经交给 common.js 的 player 管 */
let data = null;     // 整份 JSON（模板都从这里取）
let steps = [];      // 当前 n 生成出来的步骤序列
let currentN = 3;    // 当前使用的 n
let labels = {};     // 「状态 → 中文名」映射，由 renderLegend 生成

const codePanel = createCodePanel(el.code); // 代码区组件，渲染与高亮都委托给它



/* ---------- 1. 每步渲染：解说条、行高亮、栈帧、计数（d1 独有） ---------- */

/**
 * 在已高亮的行内圈出「即将执行的调用」——难点 1 的二次突出，d1 专有。
 * 公共的代码面板只负责整行高亮，行内怎么标由本页决定。
 * @param {HTMLElement|null} li   当前行元素（codePanel.paint 的返回值）
 * @param {string} [call]         即将执行的调用表达式，如 "fib(n - 1)"；没有就不画框
 */
function markCall(li, call) {
  if (!li || !call) return;

  const body = li.firstElementChild;
  const text = li.dataset.text;
  // 用 indexOf 定位而不是写死列号：JSON 里改了写法，框会自动退化成普通文本
  const at = text.indexOf(call);
  if (at < 0) return;

  body.replaceChildren(
    document.createTextNode(text.slice(0, at)),
    make('span', 'call', call),                      // 虚线框
    document.createTextNode(text.slice(at + call.length)),
  );
}

/**
 * 建一张帧的「变量快照」面板：默认收起，点卡片时由 CSS 展开。
 * 变量名与中文标签来自 JSON 的 data.frame.snapVars，值从 frame.vars 取；
 * 还没算出的槽位显示 data.frame.snapPending。
 * @param {object} frame 栈帧对象（含 vars 局部变量快照）
 * @returns {HTMLElement}
 */
function makeSnap(frame) {
  const snap = make('div', 'frame-snap');
  snap.append(make('p', 'snap-title', data.frame.snapTitle));

  const list = make('dl', 'snap-list');
  (data.frame.snapVars || []).forEach(({ key, label }) => {
    const value = frame.vars[key]; // 未算出的槽是 undefined，别用 || 判，0 会被误吞
    list.append(
      make('dt', '', label),
      make('dd', '', value === undefined ? data.frame.snapPending : String(value)),
    );
  });
  snap.append(list);
  return snap;
}

/** 按第 i 步重画一次画面（不做压栈/弹栈计算，只画快照） */
function renderStep(i) {
  const step = steps[i];
  if (!step) return;

  el.narration.textContent = step.text;
  el.counter.textContent = `第 ${i + 1} / ${steps.length} 步`;

  // 代码区：公共面板做整行高亮，再叠一层 d1 的调用框
  markCall(codePanel.paint(step.line), step.call);

  // 栈帧：stack 按「栈底 → 栈顶」存放，CSS 用 column-reverse 让栈顶显示在上方
  el.stack.replaceChildren();
  step.stack.forEach((frame, depth) => {
    const li = make('li', `frame state-${frame.state}`);
    if (depth === step.stack.length - 1) li.classList.add('top'); // 栈顶加标记
    li.style.setProperty('--h', 210 + depth * 8); // 越深色相越冷（蓝 → 靛）
    li.style.setProperty('--l', 97 - depth * 2);  // 越深底色越实，层次一眼可分
    li.tabIndex = 0;          // 帧可聚焦，键盘也能展开快照
    li.setAttribute('role', 'button');

    const head = make('div', 'frame-head');
    head.append(
      make('b', '', `fib(n=${frame.n})`),                            // 每帧自己那份 n
      make('span', 'badge', labels[frame.state] || frame.state),     // 状态徽章
    );
    li.append(
      head,
      make('p', 'frame-note', frame.note),       // 局部状态
      make('p', 'frame-ret', `↩ ${frame.ret}`),  // 返回地址
      makeSnap(frame),                           // 变量快照：默认收起，点卡片展开
    );
    el.stack.append(li);
  });

  el.depth.textContent = `栈深 ${step.stack.length}`;
  el.prevBtn.disabled = i === 0;
  el.nextBtn.disabled = i === steps.length - 1;

  savePersist('d1', { step: i }); // 记住本次进度
}

/* ---------- 2. 图例：难点 1 画面右下角的三色说明（d1 独有） ---------- */

/**
 * 渲染图例：状态色块 + 中文名。
 * 开题说明里只有难点 1 的画面含图例，所以它不属于公共组件。
 * @returns {object} 「状态 → 中文名」映射，帧上的徽章直接复用，不再写第二份中文
 */
function renderLegend(items) {
  el.legend.replaceChildren();
  const map = {};
  items.forEach(({ state, label }) => {
    map[state] = label;
    el.legend.append(make('span', `chip state-${state}`, label));
  });
  return map;
}

/* ---------- 3. 播放器：状态机在 common.js，这里只把画面接上 ---------- */

const player = createPlayer({
  interval: PLAY_INTERVAL,
  onStep: renderStep,
  onPlayState: (playing) => { el.playBtn.textContent = playing ? '暂停' : '播放'; },
});

/** 换 n：整条序列重新生成，并从第 1 步开始（开题说明：改 n 后重新生成调用序列） */
function rebuild(n) {
  currentN = n;
  el.paramInput.value = n;    // 输入框与当前序列保持同步
  steps = buildTrace(n);
  player.load(steps.length);  // 内部会停播并回到第 1 步
  savePersist('d1', { n });   // 记住本页这次取的 n
}

/* ---------- 4. 绑定事件（d1 的控件语义） ---------- */

function bindEvents() {
  $$('[data-act]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const act = btn.dataset.act;
      if (act === 'play') return player.toggle();
      player.pause(); // 其它操作先停下自动播放
      if (act === 'prev') player.prev();
      if (act === 'next') player.next();
      if (act === 'reset') { player.goTo(0); el.status.textContent = ''; }
    });
  });

  // 点栈帧卡片：展开 / 收起该帧的变量快照（事件委托，帧每次重画也不用重绑）
  el.stack.addEventListener('click', (e) => {
    const frame = e.target.closest('.frame');
    if (frame) frame.classList.toggle('open');
  });

  // 键盘：焦点落在帧上时按 Enter / 空格同样能展开，不靠鼠标也能用
  el.stack.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const frame = e.target.closest('.frame');
    if (!frame) return;
    e.preventDefault(); // 拦下空格默认的页面滚动
    frame.classList.toggle('open');
  });

  // 改 n：合法就重算序列，非法就退回上一次的值
  el.paramInput.addEventListener('change', () => {
    const n = Number(el.paramInput.value);
    const { min, max } = data.param;
    if (!Number.isInteger(n) || n < min || n > max) {
      el.paramInput.value = currentN;
      el.status.textContent = `n 请填 ${min}–${max} 之间的整数。`;
      return;
    }
    el.status.textContent = '';
    rebuild(n);
  });
}

/* ---------- 5. 启动 ---------- */

async function init() {
  try {
    data = await loadData(DATA_URL); // await 之后 data 才可用，下面的代码不会早于它执行
  } catch (err) {
    showLoadError(el.status, err, DATA_FILE);
    return;
  }

  el.title.textContent = data.title;
  el.summary.textContent = data.summary;

  codePanel.render(data.code);
  // 代码区右上角那行小字也来自数据，顺便说明虚线框的含义
  const hint = $('.muted', el.code.closest('.panel'));
  hint.classList.add('code-hint');
  hint.textContent = data.codeHint;
  hint.title = data.codeHint; // 窄屏被省略时可悬停看全

  labels = renderLegend(data.legend); // 图例文字来自 JSON，同时得到徽章用的中文名
  renderParam({ label: el.paramLabel, input: el.paramInput, hint: el.hint }, data.param);
  bindEvents();
  const saved = loadPersist('d1');
  const startN = clamp(saved.n ?? data.param.default, data.param.min, data.param.max);
  rebuild(startN); // 按本页上次取的 n 生成序列
  if (saved.step) player.goTo(clamp(saved.step, 0, steps.length - 1)); // 回到上次进度
}

init();