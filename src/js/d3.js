const DATA_FILE = 'data/d3.json';
const DATA_URL = `../${DATA_FILE}`;
const MAX_N = 32; // 滑块上限；再往上真的会栈溢出

/**
 * 调用次数递推：C(n) = C(n-1) + C(n-2) + 1，C(0) = C(1) = 1。
 * 一次循环算到 32，比真跑一遍递归快得多，也不会把浏览器的调用栈压爆。
 * 对照开题说明：C(5)=15、C(10)=177、C(20)=21891、C(30)=2692537，全部对得上。
 */
const CALLS = (() => {
  const list = [1, 1];
  for (let i = 2; i <= MAX_N; i += 1) list[i] = list[i - 1] + list[i - 2] + 1;
  return list;
})();

const el = {
  title: $('#title'),
  summary: $('#summary'),
  paramLabel: $('#param-label'),
  paramHint: $('#param-hint'),
  range: $('#n-range'),
  rangeMin: $('#range-min'),
  rangeMax: $('#range-max'),
  nValue: $('#n-value'),
  callsLabel: $('#calls-label'),
  callsValue: $('#calls-value'),
  callsUnit: $('#calls-unit'),
  depthLabel: $('#depth-label'),
  depthValue: $('#depth-value'),
  depthUnit: $('#depth-unit'),
  chart: $('#chart'),
  chartHint: $('#chart-hint'),
  chartLegend: $('#chart-legend'),
  chartNote: $('#chart-note'),
  scaleToggle: $('#scale-toggle'),
  warning: $('#warning'),
  runHint: $('#run-hint'),
  runCounter: $('#run-counter'),
  runTime: $('#run-time'),
  runStatus: $('#run-status'),
  runBtn: $('#run-btn'),
  bar: $('#bar'),
  barFill: $('#bar-fill'),
  convertHint: $('#convert-hint'),
  convertText: $('#convert-text'),
  convertCompare: $('#convert-compare'),
  rateLabel: $('#rate-label'),
  rateInput: $('#rate-input'),
  rateHint: $('#rate-hint'),
  formula: $('#formula'),
  status: $('#status'),
};

let data = null;
let currentN = 5;
let mode = 'log';        // 纵轴刻度：log / linear
let rate = 1000000;      // 每秒调用次数（只影响换算与实测节奏）
let run = null;          // 实测窗口的动画状态

/* ---------- 1. 数字与时间的格式化 ---------- */

const fmt = (value) => value.toLocaleString('zh-CN');

/** 轴上用短标签：1万 / 100万，避免刻度把左侧挤爆 */
const compact = (value) => {
  if (value >= 1e8) return `${value / 1e8}亿`;
  if (value >= 1e4) return `${value / 1e4}万`;
  return String(value);
};

/** 向上取整到 1 / 2 / 5 × 10^k 这类「好看」的数，用作线性纵轴上限 */
const niceCeil = (value) => {
  const mag = Math.pow(10, Math.floor(Math.log10(value)));
  const unit = value / mag;
  const nice = unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 5 ? 5 : 10;
  return nice * mag;
};

/** 生成 0 到 top 的线性刻度数组 */
const linearTicks = (top) => {
  const step = niceCeil(top / 7);
  const ticks = [];
  for (let v = 0; v < top - step / 2; v += step) ticks.push(v);
  ticks.push(top);
  return ticks;
};

/** 秒 → 人话；单位词来自 JSON，方便以后改文案 */
function formatTime(seconds) {
  const unit = data.convert.units;
  if (seconds < 0.001) return `不到 1 ${unit.ms}`;
  if (seconds < 1) return `${(seconds * 1000).toFixed(seconds * 1000 < 10 ? 1 : 0)} ${unit.ms}`;
  if (seconds < 60) return `${seconds.toFixed(2)} ${unit.s}`;
  if (seconds < 3600) return `${(seconds / 60).toFixed(1)} ${unit.min}`;
  if (seconds < 86400) return `${(seconds / 3600).toFixed(1)} ${unit.hour}`;
  if (seconds < 31536000) return `${(seconds / 86400).toFixed(1)} ${unit.day}`;
  return `${(seconds / 31536000).toFixed(1)} ${unit.year}`;
}

/* ---------- 2. 画双曲线（canvas，不引图表库） ---------- */

function drawChart() {
  const canvas = el.chart;
  const wrap = canvas.parentElement;
  const width = Math.max(320, wrap.clientWidth);
  const height = 340;
  const dpr = Math.min(window.devicePixelRatio || 1, 2); // 高分屏按 2 倍画，再多就浪费

  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;

  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const pad = { l: 74, r: 24, t: 20, b: 42 };
  const plotW = width - pad.l - pad.r;
  const plotH = height - pad.t - pad.b;
  const logTop = 7; // 10^7，刚好盖住 700 万
  // 线性刻度：纵轴上限贴着当前 n 走，n 小时不再被 700 万压成贴地的一条线
  const linearTop = niceCeil(Math.max(CALLS[currentN], 10));

  const x = (n) => pad.l + ((n - 1) / (MAX_N - 1)) * plotW;
  const y = (value) => {
    if (mode === 'log') {
      // 对数刻度：1 贴底，1000 万贴顶
      return pad.t + plotH * (1 - Math.log10(Math.max(value, 1)) / logTop);
    }
    return pad.t + plotH * (1 - Math.min(value / linearTop, 1));
  };

  ctx.font = '11px "Segoe UI", "Microsoft YaHei", sans-serif';
  ctx.textBaseline = 'middle';

  // 横向网格与刻度
  const yTicks = mode === 'log'
    ? [1, 10, 100, 1e3, 1e4, 1e5, 1e6, 1e7]
    : linearTicks(linearTop);
  yTicks.forEach((value) => {
    const yy = y(value);
    ctx.strokeStyle = '#eef2fa';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.l, yy);
    ctx.lineTo(width - pad.r, yy);
    ctx.stroke();
    ctx.fillStyle = '#98a4b8';
    ctx.textAlign = 'right';
    ctx.fillText(compact(value), pad.l - 8, yy);
  });

  // 纵向网格与 n 刻度
  [1, 5, 10, 15, 20, 25, 30, 32].forEach((n) => {
    const xx = x(n);
    ctx.strokeStyle = '#f3f6fc';
    ctx.beginPath();
    ctx.moveTo(xx, pad.t);
    ctx.lineTo(xx, pad.t + plotH);
    ctx.stroke();
    ctx.fillStyle = '#98a4b8';
    ctx.textAlign = 'center';
    ctx.fillText(String(n), xx, height - pad.b + 16);
  });

  // 坐标轴
  ctx.strokeStyle = '#dfe6f2';
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t);
  ctx.lineTo(pad.l, pad.t + plotH);
  ctx.lineTo(width - pad.r, pad.t + plotH);
  ctx.stroke();

  // 纵轴标题竖排，横排会与左上角的刻度数字撞在一起
  ctx.save();
  ctx.translate(13, pad.t + plotH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#8a97ac';
  ctx.textAlign = 'center';
  ctx.fillText(`${data.chart.axisY}（${mode === 'log' ? '对数' : '线性'}）`, 0, 0);
  ctx.restore();

  /** 画一条序列：n 从 1 到 32 逐点连线 */
  const series = (getValue, color, lineWidth) => {
    ctx.beginPath();
    for (let n = 1; n <= MAX_N; n += 1) {
      const px = x(n);
      const py = y(getValue(n));
      if (n === 1) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  };
  ctx.save();
  ctx.beginPath();
  ctx.rect(pad.l, pad.t, plotW, plotH);
  ctx.clip();
  series((n) => CALLS[n], '#d98b1c', 2.6); // 调用次数：指数
  series((n) => n, '#2b4573', 2.4);        // 栈深：线性
  ctx.restore();

  // 当前 n 的游标
  const cx = x(currentN);
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = '#b9c4d6';
  ctx.beginPath();
  ctx.moveTo(cx, pad.t);
  ctx.lineTo(cx, pad.t + plotH);
  ctx.stroke();
  ctx.setLineDash([]);

  const dot = (value, color) => {
    const cy = y(value);
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
    return cy;
  };

  const callsY = dot(CALLS[currentN], '#d98b1c');
  const depthY = dot(currentN, '#2b4573');

  /** 带白底的小标签：曲线密集处也不会糊在网格线上 */
  const label = (text, px, py, color) => {
    ctx.font = '600 11.5px "Segoe UI", "Microsoft YaHei", sans-serif';
    const boxW = ctx.measureText(text).width + 12;
    const boxX = Math.max(pad.l, Math.min(width - pad.r - boxW, px));
    const boxY = Math.max(pad.t, Math.min(pad.t + plotH - 20, py));
    ctx.fillStyle = 'rgba(255,255,255,.94)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(boxX, boxY, boxW, 20, 6);
    else ctx.rect(boxX, boxY, boxW, 20);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, boxX + 6, boxY + 10);
  };

  // 调用次数标签放点的上方、栈深标签放点的下方，两个标签不会互相压住
  label(fill(data.chart.cursorCalls, { value: fmt(CALLS[currentN]) }), cx + 10, callsY - 34, '#b8690a');
  label(fill(data.chart.cursorDepth, { n: currentN }), cx + 10, depthY + 14, '#2b4573');
}

/* ---------- 3. 数字、换算条、图注 ---------- */

function renderStats() {
  el.nValue.textContent = currentN;
  el.callsValue.textContent = fmt(CALLS[currentN]);
  el.depthValue.textContent = currentN;
  el.warning.textContent = currentN >= 31
    ? fill(data.chart.warning, { n: currentN, calls: fmt(CALLS[currentN]) })
    : '';
}

function renderConvert() {
  const total = CALLS[currentN];
  el.convertText.textContent = fill(data.convert.text, {
    rate: fmt(rate),
    n: currentN,
    calls: fmt(total),
    time: formatTime(total / rate),
  });
  el.convertCompare.textContent = fill(data.convert.compare, {
    t20: formatTime(CALLS[20] / rate),
    t30: formatTime(CALLS[30] / rate),
    times: Math.round(CALLS[30] / CALLS[20]),
  });
  el.runHint.textContent = fill(data.run.hint, { rate: fmt(rate) });
  if (!run) el.runStatus.textContent = fill(data.run.idle, { rate: fmt(rate), n: currentN });
}

function renderChartText() {
  el.chartNote.textContent = data.chart.notes[mode];
  el.scaleToggle.textContent = mode === 'log' ? data.chart.toLinear : data.chart.toLog;
}

/* ---------- 4. 实测窗口：按固定速率推进，看进度条能走多少 ---------- */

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

/* ---------- 5. 主更新入口 ---------- */

function setN(n) {
  currentN = n;
  savePersist('d3', { n });
  el.range.value = n;
  // 滑块左侧填色比例：32 档里的第几档
  el.range.style.setProperty('--fill', `${((n - 1) / (MAX_N - 1)) * 100}%`);
  resetRun();
  renderStats();
  renderConvert();
  drawChart();
}

function setRate(next) {
  rate = next;
  el.rateInput.value = next;
  resetRun();
  renderConvert();
}

/* ---------- 6. 事件 ---------- */

function bindEvents() {
  el.range.addEventListener('input', () => setN(Number(el.range.value)));

  el.scaleToggle.addEventListener('click', () => {
    mode = mode === 'log' ? 'linear' : 'log';
    renderChartText();
    drawChart();
  });

  el.runBtn.addEventListener('click', () => (run ? stopRun() : startRun()));

  el.rateInput.addEventListener('change', () => {
    const value = Number(el.rateInput.value);
    if (!Number.isFinite(value) || value < 1000) {
      el.rateInput.value = rate;
      el.status.textContent = '每秒调用次数至少填 1000。';
      return;
    }
    el.status.textContent = '';
    setRate(Math.round(value));
  });

  // 容器宽度变了要重画：canvas 不会自己跟着 CSS 伸缩
  if (window.ResizeObserver) {
    const observer = new ResizeObserver(() => drawChart());
    observer.observe(el.chart.parentElement);
  } else {
    window.addEventListener('resize', drawChart);
  }
}

/* ---------- 7. 启动 ---------- */

async function init() {
  try {
    data = await loadData(DATA_URL);
  } catch (err) {
    showLoadError(el.status, err, DATA_FILE);
    return;
  }

  el.title.textContent = data.title;
  el.summary.textContent = data.summary;

  // 参数区（名称 / 范围 / 默认值 / 说明）与 d1、d2 是同一套，交给公共渲染
  renderParam({ label: el.paramLabel, input: el.range, hint: el.paramHint }, data.param);
  el.range.style.setProperty('--fill', '0%'); // 真正的比例等 setN 写
  el.rangeMin.textContent = data.param.min;
  el.rangeMax.textContent = data.param.max;

  el.callsLabel.textContent = data.stats.calls;
  el.callsUnit.textContent = data.stats.callsUnit;
  el.depthLabel.textContent = data.stats.depth;
  el.depthUnit.textContent = data.stats.depthUnit;

  el.chartHint.textContent = data.chart.hint;
  el.chart.setAttribute('role', 'img');
  el.chart.setAttribute('aria-label', data.chart.head);
  el.chartLegend.replaceChildren(
    make('span', 'chip chip-calls', data.chart.callsLabel),
    make('span', 'chip chip-depth', data.chart.depthLabel),
  );

  el.runBtn.textContent = data.run.button;
  el.rateLabel.textContent = data.run.rate;
  el.rateHint.textContent = data.run.rateHint;
  el.convertHint.textContent = data.convert.hint;
  el.formula.textContent = data.formula;

  rate = 1000000;
  el.rateInput.value = rate;

  renderChartText();
  bindEvents();
  const saved = loadPersist('d3');
  const startN = clamp(saved.n ?? data.param.default, data.param.min, data.param.max);
  setN(startN); // 按本页上次取的 n 打开
}

init();