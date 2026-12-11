const DATA_FILE = 'data/d3.json';
const DATA_URL = `../${DATA_FILE}`;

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

/* ---------- 事件 ---------- */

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