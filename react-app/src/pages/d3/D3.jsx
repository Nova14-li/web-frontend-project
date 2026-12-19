import { useCallback, useEffect, useRef, useState } from 'react';
import Topbar from '../../components/Topbar';
import IndexNav from '../../components/IndexNav';
import ChartPanel from './ChartPanel';
import { CALLS, MAX_N } from './d3_calls';
import { fmt, formatTime } from './d3_format';
import { loadData, fill, clamp } from '../../lib/utils';
import { usePersist } from '../../hooks/usePersist';
import './d3.css';

const DATA_FILE = 'data/d3.json';
const DATA_URL = './data/d3.json'; // public/ 目录由 Vite 挂到站点根路径
const RUN_LIMIT = 1000; // 观察窗口 1 秒：跑不完就停，用已完成比例反推剩余时间
const DEFAULT_RATE = 1000000; // 每秒调用次数（只影响换算与实测节奏）

export default function D3() {
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [status, setStatus] = useState('');
  const [n, setN] = useState(5);
  const [mode, setMode] = useState('log'); // 纵轴刻度：log / linear
  const [rate, setRate] = useState(DEFAULT_RATE);
  const [rateValue, setRateValue] = useState(String(DEFAULT_RATE));

  // 实测窗口：phase 标记当前阶段，msg 存放结束语（跑完 / 超时 / 手动停）
  const [runPhase, setRunPhase] = useState('idle'); // idle | running | done | timeout | stopped
  const [runMsg, setRunMsg] = useState('');
  const [barWidth, setBarWidth] = useState('0%');
  const [ariaNow, setAriaNow] = useState(0);
  const [runCounter, setRunCounter] = useState('');
  const [runTime, setRunTime] = useState('');
  const runRef = useRef(null); // { total, rate, started, raf } | null

  const { load: readPersist, save: writePersist } = usePersist('d3');

  /* ---------- 1. 取数据 ---------- */
  useEffect(() => {
    let cancelled = false;
    loadData(DATA_URL)
      .then((json) => {
        if (!cancelled) setData(json);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /* ---------- 2. 数据就绪后按上次取的 n 恢复 ---------- */
  useEffect(() => {
    if (!data) return;
    const saved = readPersist();
    setN(clamp(saved.n ?? data.param.default, data.param.min, data.param.max));
  }, [data, readPersist]);

  /* ---------- 3. 实测窗口：重置 / 停止 / 启动 ---------- */
  const resetRun = useCallback(() => {
    if (runRef.current) cancelAnimationFrame(runRef.current.raf);
    runRef.current = null;
    setRunPhase('idle');
    setBarWidth('0%');
    setAriaNow(0);
    setRunCounter('');
    setRunTime('');
  }, []);

  const stopRun = useCallback(() => {
    const r = runRef.current;
    if (!r) return;
    cancelAnimationFrame(r.raf);
    const elapsed = performance.now() - r.started;
    const done = Math.min(r.total, Math.floor((elapsed / 1000) * r.rate));
    const percent = r.total ? done / r.total : 1;
    runRef.current = null;
    setRunPhase('stopped');
    setRunMsg(fill(data.run.stopped, {
      percent: `${(percent * 100).toFixed(1)}%`,
      time: formatTime(elapsed / 1000, data.convert.units),
    }));
  }, [data]);

  const startRun = useCallback(() => {
    const total = CALLS[n];
    const started = performance.now();
    runRef.current = { total, rate, started, raf: 0 };
    setRunPhase('running');
    setRunMsg('');

    const tick = () => {
      const r = runRef.current;
      if (!r) return;
      const elapsed = performance.now() - r.started;
      const done = Math.min(r.total, Math.floor((elapsed / 1000) * r.rate));
      const percent = r.total ? done / r.total : 1;

      setBarWidth(`${(percent * 100).toFixed(2)}%`);
      setAriaNow(Math.round(percent * 100));
      setRunCounter(fill(data.run.running, { done: fmt(done), total: fmt(r.total) }));
      setRunTime(fill(data.run.elapsed, { time: formatTime(elapsed / 1000, data.convert.units) }));

      if (done >= r.total) {
        runRef.current = null;
        setRunPhase('done');
        setRunMsg(fill(data.run.done, { total: fmt(r.total), time: formatTime(elapsed / 1000, data.convert.units) }));
        return;
      }
      if (elapsed >= RUN_LIMIT) {
        // 观察窗口到点还没跑完：停在当场，用剩余次数反推还要多久
        const rest = (r.total - done) / r.rate;
        runRef.current = null;
        setRunPhase('timeout');
        setRunMsg(fill(data.run.timeout, {
          time: formatTime(elapsed / 1000, data.convert.units),
          percent: `${(percent * 100).toFixed(1)}%`,
          rest: formatTime(rest, data.convert.units),
        }));
        return;
      }
      r.raf = requestAnimationFrame(tick);
    };
    runRef.current.raf = requestAnimationFrame(tick);
  }, [data, n, rate]);

  /* ---------- 4. 换 n：写回持久化并重置实测窗口 ---------- */
  const handleSetN = useCallback((nextN) => {
    setN(nextN);
    writePersist({ n: nextN });
    resetRun();
  }, [writePersist, resetRun]);

  /* ---------- 5. 速率提交与校验（对应原 input 的 change 事件） ---------- */
  const commitRate = useCallback(() => {
    if (!data) return;
    const value = Number(rateValue);
    if (!Number.isFinite(value) || value < 1000) {
      setRateValue(String(rate));
      setStatus('每秒调用次数不能少于 1000，已恢复为上一次的数值。');
      return;
    }
    setStatus('');
    const next = Math.round(value);
    setRate(next);
    setRateValue(String(next));
    resetRun();
  }, [data, rateValue, rate, resetRun]);

  /* ---------- 6. 卸载时取消动画 ---------- */
  useEffect(() => () => {
    if (runRef.current) cancelAnimationFrame(runRef.current.raf);
    runRef.current = null;
  }, []);

  /* ---------- 7. 加载失败 / 加载中 ---------- */
  if (loadError) {
    return (
      <div className="d3">
        <Topbar tag="难点 3 / 3 · 调用次数与栈深" />
        <main className="wrap">
          <p className="status error" role="alert">
            页面内容没有加载成功（错误信息：{loadError.message}）。请刷新页面重试；如果你是在浏览器里直接打开本地文件，请改为通过网站地址访问；仍然不行请联系老师。
          </p>
        </main>
        <IndexNav current="/d3" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="d3">
        <Topbar tag="难点 3 / 3 · 调用次数与栈深" />
        <main className="wrap">
          <p className="status">正在加载，请稍候…</p>
        </main>
        <IndexNav current="/d3" />
      </div>
    );
  }

  /* ---------- 8. 派生文案（原 renderStats / renderConvert / renderChartText 的产物） ---------- */
  const total = CALLS[n];
  const warning = n >= 31 ? fill(data.chart.warning, { n, calls: fmt(total) }) : '';
  const runHint = fill(data.run.hint, { rate: fmt(rate) });
  const convertText = fill(data.convert.text, {
    rate: fmt(rate),
    n,
    calls: fmt(total),
    time: formatTime(total / rate, data.convert.units),
  });
  const convertCompare = fill(data.convert.compare, {
    t20: formatTime(CALLS[20] / rate, data.convert.units),
    t30: formatTime(CALLS[30] / rate, data.convert.units),
    times: Math.round(CALLS[30] / CALLS[20]),
  });
  const runBtnText = runPhase === 'running' ? data.run.stop : data.run.button;
  const runStatus = runPhase === 'running'
    ? ''
    : runPhase === 'idle'
      ? fill(data.run.idle, { rate: fmt(rate), n })
      : runMsg;
  const scaleToggleText = mode === 'log' ? data.chart.toLinear : data.chart.toLog;

  return (
    <div className="d3">
      <Topbar tag="难点 3 / 3 · 调用次数与栈深" />

      <main className="wrap">
        <h1 className="page-title">{data.title}</h1>
        <p className="page-summary">{data.summary}</p>

        {/* 上半：滑块 + 两个大数字 */}
        <section className="d3-top">
          <div className="panel param-card">
            <div className="panel-head">参数<span className="code-hint" title={data.param.hint}>{data.param.hint}</span></div>
            <div className="panel-body">
              <label className="n-label" htmlFor="n-range">{data.param.label}</label>
              <div className="n-value"><span>{n}</span><small>n</small></div>
              <input
                id="n-range"
                type="range"
                min={data.param.min}
                max={data.param.max}
                step="1"
                value={n}
                onChange={(e) => handleSetN(Number(e.target.value))}
                style={{ '--fill': `${((n - 1) / (MAX_N - 1)) * 100}%` }}
              />
              <div className="range-scale"><span>{data.param.min}</span><span>{data.param.max}</span></div>
            </div>
          </div>

          <div className="stats">
            <div className="stat stat-calls">
              <span className="stat-label">{data.stats.calls}</span>
              <span className="stat-num">{fmt(total)}</span>
              <span className="stat-unit">{data.stats.callsUnit}</span>
            </div>
            <div className="stat stat-depth">
              <span className="stat-label">{data.stats.depth}</span>
              <span className="stat-num">{n}</span>
              <span className="stat-unit">{data.stats.depthUnit}</span>
            </div>
          </div>
        </section>

        {/* 双曲线图：canvas 手绘，不引图表库 */}
        <section className="panel chart-panel">
          <div className="panel-head">调用次数与栈深<span className="code-hint" title={data.chart.hint}>{data.chart.hint}</span></div>
          <ChartPanel n={n} mode={mode} config={data.chart} />
          <div className="chart-foot">
            <div className="legend">
              <span className="chip chip-calls">{data.chart.callsLabel}</span>
              <span className="chip chip-depth">{data.chart.depthLabel}</span>
            </div>
            <button type="button" className="ghost" onClick={() => setMode(mode === 'log' ? 'linear' : 'log')}>
              {scaleToggleText}
            </button>
          </div>
          <p className="chart-note">{data.chart.notes[mode]}</p>
        </section>

        <p className="status warning" role="alert">{warning}</p>

        {/* 下半：实测窗口 + 现实时间换算 */}
        <div className="d3-bottom">
          <section className="panel">
            <div className="panel-head">模拟运行<span className="code-hint" title={runHint}>{runHint}</span></div>
            <div className="panel-body">
              <div className="run-row">
                <span className="run-counter">{runCounter}</span>
                <span className="run-time">{runTime}</span>
              </div>
              <div className="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={ariaNow}>
                <div className="bar-fill" style={{ width: barWidth }} />
              </div>
              <div className="run-actions">
                <button type="button" onClick={runPhase === 'running' ? stopRun : startRun}>{runBtnText}</button>
                <span className="run-status">{runStatus}</span>
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">换算成真实时间<span className="code-hint" title={data.convert.hint}>{data.convert.hint}</span></div>
            <div className="panel-body convert-body">
              <p className="convert-text">{convertText}</p>
              <p className="convert-compare">{convertCompare}</p>
              <label className="param">
                <span>{data.run.rate}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  step="1000"
                  value={rateValue}
                  onChange={(e) => setRateValue(e.target.value)}
                  onBlur={commitRate}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur();
                  }}
                />
              </label>
              <p className="hint">{data.run.rateHint}</p>
            </div>
          </section>
        </div>

        <p className="hint">{data.formula}</p>
        <p className="status" role="alert">{status}</p>
      </main>

      <IndexNav current="/d3" />
    </div>
  );
}