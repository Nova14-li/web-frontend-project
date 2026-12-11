/* ---------- 数字、换算条、图注 ---------- */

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

/* ---------- 主更新入口 ---------- */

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