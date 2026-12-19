import { useCallback, useEffect, useRef, useState } from 'react';
import Topbar from '../../components/Topbar';
import IndexNav from '../../components/IndexNav';
import Narration from '../../components/Narration';
import CodePanel from '../../components/CodePanel';
import ParamInput from '../../components/ParamInput';
import { usePlayer } from '../../hooks/usePlayer';
import { usePersist } from '../../hooks/usePersist';
import { loadData, fill, clamp } from '../../lib/utils';
import { buildTrace } from './d2_buildTrace';
import StackPanel from './StackPanel';
import AssemblyPanel from './AssemblyPanel';
import QuizPanel from './QuizPanel';
import ReplayPanel from './ReplayPanel';
import './d2.css';

const DATA_FILE = 'data/d2.json';
const DATA_URL = './data/d2.json'; // public/ 目录由 Vite 挂到站点根路径
const AUTO_MS = 700; // 演示时每步自动前进的间隔，只影响节奏
const PACE_SEC = (AUTO_MS / 1000).toFixed(1);
const CALL_LINE = 3;
const SVG_NS = 'http://www.w3.org/2000/svg';

export default function D2() {
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [steps, setSteps] = useState([]);
  const [returns, setReturns] = useState([]);
  const [askTotal, setAskTotal] = useState(0);
  const [currentN, setCurrentN] = useState(3);
  const [paramValue, setParamValue] = useState('3');
  const [status, setStatus] = useState('');
  const [streak, setStreak] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [showHint, setShowHint] = useState(true);
  const [started, setStarted] = useState(false);
  const [running, setRunning] = useState(false);
  const [replayOpen, setReplayOpen] = useState(false);

  // 判定题交互状态（只对 ask 步骤有意义）
  const [selected, setSelected] = useState(null);
  const [wrongOptionId, setWrongOptionId] = useState(null);
  const [answered, setAnswered] = useState(false);
  const [tryCount, setTryCount] = useState(0);
  const [feedback, setFeedback] = useState({ text: '', tone: '' });
  const [counterExampleVisible, setCounterExampleVisible] = useState(false);
  const [shakeDepth, setShakeDepth] = useState(null);
  const [targetSlot, setTargetSlot] = useState(null);

  const { load, goTo, next, index } = usePlayer({});
  const { load: readPersist, save: writePersist } = usePersist('d2');

  const stageRef = useRef(null);
  const backLinesRef = useRef(null);
  const codePanelRef = useRef(null);
  const stackRef = useRef(null);
  const asmRef = useRef(null);
  const flyLayerRef = useRef(null);
  const ceTimerRef = useRef(null);
  const shakeTimerRef = useRef(null);

  const step = steps[index];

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

  /* ---------- 2. 数据就绪后按上次取的 n 生成序列、恢复成绩/提示/进度 ---------- */
  useEffect(() => {
    if (!data) return;
    const saved = readPersist();
    const n = clamp(saved.n ?? data.param.default, data.param.min, data.param.max);
    const trace = buildTrace(data, n);
    setSteps(trace.steps);
    setReturns(trace.returns);
    setAskTotal(trace.steps.filter((s) => s.ask).length);
    setCurrentN(n);
    setParamValue(String(n));
    setStreak(saved.streak ?? 0);
    setWrongCount(Number.isFinite(saved.wrong) ? saved.wrong : 0);
    setShowHint(saved.hint ?? true);
    setStarted(false);
    load(trace.steps.length);
    if (saved.step != null) {
      goTo(clamp(saved.step, 0, trace.steps.length - 1));
    }
  }, [data, load, goTo, readPersist]);

  /* ---------- 3. 记住本次进度 ---------- */
  useEffect(() => {
    if (steps.length) writePersist({ step: index });
  }, [index, steps.length, writePersist]);

  /* ---------- 4. 记住成绩 ---------- */
  useEffect(() => {
    if (steps.length) writePersist({ streak, wrong: wrongCount });
  }, [streak, wrongCount, steps.length, writePersist]);

  /* ---------- 5. 每次换步：重置判定题交互状态，并决定状态栏文字 ---------- */
  useEffect(() => {
    if (!data || !steps.length) return;
    setSelected(null);
    setWrongOptionId(null);
    setAnswered(false);
    setTryCount(0);
    setFeedback({ text: '', tone: '' });
    setCounterExampleVisible(false);
    setTargetSlot(null);
    setShakeDepth(null);
    const currentAsk = step?.ask ?? null;
    if (currentAsk) setStatus(data.ask.needAnswer);
    else setStatus((prev) => (prev === data.ask.needAnswer ? '' : prev));
  }, [index, steps, step, data]);

  /* ---------- 6. 程序自己往下跑：开始演示后，非判定步定时推进 ---------- */
  useEffect(() => {
    if (!data || !steps.length) return;
    const atEnd = index >= steps.length - 1;
    if (step?.ask || atEnd || !started) {
      setRunning(false);
      return;
    }
    setRunning(true);
    const t = setTimeout(() => {
      if (index < steps.length - 1) next();
    }, AUTO_MS);
    return () => clearTimeout(t);
  }, [data, steps, index, started, step, next]);

  /* ---------- 7. 返回地址连线：被问的那一层「↩」牵到代码第 3 行 ---------- */
  const drawBackLines = useCallback(() => {
    const stage = stageRef.current;
    const svg = backLinesRef.current;
    const stack = stackRef.current;
    const codePanel = codePanelRef.current;
    if (!stage || !svg || !stack || !codePanel) return;
    const code = codePanel.querySelector('ol.code');
    if (!code) return;

    const box = stage.getBoundingClientRect();
    const w = Math.round(box.width);
    const h = Math.round(box.height);
    svg.setAttribute('width', String(w));
    svg.setAttribute('height', String(h));
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    if (!showHint || window.innerWidth <= 1000) return;

    const frame = stack.querySelector('.frame.is-asked');
    const row = code.children[CALL_LINE - 1];
    if (!frame || !row) return;
    if (Number(frame.dataset.depth) <= 1) return;

    const ret = frame.querySelector('.frame-ret');
    if (!ret) return;

    const retBox = ret.getBoundingClientRect();
    const rowBox = row.getBoundingClientRect();
    const panelBox = codePanel.getBoundingClientRect();

    const x0 = retBox.left - box.left - 4;
    const y0 = retBox.top - box.top + retBox.height / 2;
    const endX = panelBox.right - box.left - 5;
    const y1 = rowBox.top - box.top + rowBox.height / 2;
    const bend = Math.max(18, (x0 - endX) * 0.6);

    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', `M ${x0} ${y0} C ${x0 - bend} ${y0}, ${endX + bend} ${y1}, ${endX} ${y1}`);
    path.setAttribute('class', 'back-line');
    svg.appendChild(path);

    const dot = document.createElementNS(SVG_NS, 'circle');
    dot.setAttribute('cx', String(endX));
    dot.setAttribute('cy', String(y1));
    dot.setAttribute('r', '4.5');
    dot.setAttribute('class', 'back-dot');
    svg.appendChild(dot);
  }, [showHint]);

  /* ---------- 8. 连线在每次换步 / 开关提示 / 尺寸变化后重画 ---------- */
  useEffect(() => {
    const raf = requestAnimationFrame(drawBackLines);
    return () => cancelAnimationFrame(raf);
  }, [index, showHint, drawBackLines]);

  useEffect(() => {
    let t = null;
    const onResize = () => {
      clearTimeout(t);
      t = setTimeout(drawBackLines, 120);
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      clearTimeout(t);
    };
  }, [drawBackLines]);

  useEffect(() => {
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawBackLines);
  }, [drawBackLines]);

  /* ---------- 9. 加载失败 / 加载中 ---------- */
  if (loadError) {
    return (
      <>
        <Topbar tag="难点 2 / 3 · 返回值回到哪" />
        <main className="wrap">
          <p className="status error" role="alert">
            页面内容没有加载成功（错误信息：{loadError.message}）。请刷新页面重试；如果你是在浏览器里直接打开本地文件，请改为通过网站地址访问；仍然不行请联系老师。
          </p>
        </main>
        <IndexNav current="/d2" />
      </>
    );
  }

  if (!data || steps.length === 0) {
    return (
      <>
        <Topbar tag="难点 2 / 3 · 返回值回到哪" />
        <main className="wrap">
          <p className="status">正在加载，请稍候…</p>
        </main>
        <IndexNav current="/d2" />
      </>
    );
  }

  /* ---------- 10. 派生值 ---------- */
  const stateLabel = (state) => data.states[state] || state;
  const before = steps.filter((s, i) => s.ask && i < index).length;
  const onAsk = step?.ask ? 1 : 0;
  const counterText = fill(data.score.progress, { done: before + onAsk, total: askTotal });
  const backDisabled = !steps.slice(0, index).some((s) => s.ask);

  /* ---------- 11. 事件处理 ---------- */
  const rebuild = (n, { hint = false } = {}) => {
    const trace = buildTrace(data, n);
    setCurrentN(n);
    setParamValue(String(n));
    setSteps(trace.steps);
    setReturns(trace.returns);
    setAskTotal(trace.steps.filter((s) => s.ask).length);
    setStreak(0);
    setWrongCount(0);
    setCounterExampleVisible(false);
    setStatus(hint ? data.start.again : '');
    setStarted(false);
    load(trace.steps.length);
    writePersist({ n });
  };

  const startDemo = () => {
    if (started) return;
    setStarted(true);
  };

  const toggleHint = (checked) => {
    setShowHint(checked);
    setStatus(checked ? '' : data.hintToggle.off);
    writePersist({ hint: checked });
  };

  const commitParam = () => {
    const n = Number(paramValue);
    const { min, max } = data.param;
    if (!Number.isInteger(n) || n < min || n > max) {
      setParamValue(String(currentN));
      setStatus(`n 需要是 ${min} 到 ${max} 之间的整数，已恢复为上一次的值。`);
      return;
    }
    rebuild(n, { hint: true });
  };

  const goPrevAsk = () => {
    for (let i = index - 1; i >= 0; i -= 1) {
      if (steps[i].ask) {
        goTo(i);
        return;
      }
    }
  };

  const toggleReplay = () => {
    if (!replayOpen) {
      setCounterExampleVisible(false);
      setReplayOpen(true);
    } else {
      setReplayOpen(false);
    }
  };

  const selectOption = (id) => {
    if (answered) return;
    setSelected(id);
    setWrongOptionId((prev) => (prev === id ? prev : null));
  };

  const fly = (ask) => {
    const from = stackRef.current?.querySelector(`[data-depth="${ask.childDepth}"]`);
    const to = asmRef.current?.querySelector('.slot.target');
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!from || !to || reduced || !from.animate) {
      next();
      return;
    }
    const a = from.getBoundingClientRect();
    const b = to.getBoundingClientRect();
    const bubble = document.createElement('div');
    bubble.className = 'fly-bubble';
    bubble.textContent = String(ask.value);
    flyLayerRef.current?.appendChild(bubble);
    const w = bubble.offsetWidth;
    const h = bubble.offsetHeight;
    const x0 = a.left + a.width / 2 - w / 2;
    const y0 = a.top + a.height / 2 - h / 2;
    const x1 = b.left + b.width / 2 - w / 2;
    const y1 = b.top + b.height / 2 - h / 2;
    bubble.style.transform = `translate(${x0}px, ${y0}px)`;
    const anim = bubble.animate(
      [
        { transform: `translate(${x0}px, ${y0}px) scale(.8)`, opacity: 0 },
        { transform: `translate(${(x0 + x1) / 2}px, ${Math.min(y0, y1) - 34}px) scale(1.15)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${x1}px, ${y1}px) scale(.92)`, opacity: 1 },
      ],
      { duration: 640, easing: 'cubic-bezier(.4,.05,.2,1)' },
    );
    anim.onfinish = () => {
      bubble.remove();
      next();
    };
  };

  const confirmAnswer = () => {
    const ask = step?.ask;
    if (!ask || answered) return;
    if (!selected) {
      setFeedback({ text: data.ask.retry, tone: 'bad' });
      return;
    }
    const newTryCount = tryCount + 1;
    setTryCount(newTryCount);

    if (selected === ask.slot) {
      setAnswered(true);
      setCounterExampleVisible(false);
      setStreak((s) => s + 1);
      setFeedback({ text: ask.feedback.correct, tone: 'good' });
      setStatus('');
      setTargetSlot(ask.slot);
      setTimeout(() => fly(ask), 420);
      return;
    }

    setStreak(0);
    setWrongCount((c) => c + 1);
    const wrongKey = selected === 'restart' ? 'restart' : selected === 'left' ? 'leftWrong' : 'rightWrong';
    let fb = ask.feedback[wrongKey];
    if (newTryCount >= 2) fb += ' ' + data.ask.reveal;
    setFeedback({ text: fb, tone: 'bad' });
    setWrongOptionId(selected);
    if (selected === 'restart') {
      setShakeDepth(ask.childDepth);
      clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = setTimeout(() => setShakeDepth(null), 720);
      setCounterExampleVisible(true);
      clearTimeout(ceTimerRef.current);
      ceTimerRef.current = setTimeout(() => setCounterExampleVisible(false), 9000);
    }
    setSelected(null);
  };

  return (
    <>
      <Topbar tag="难点 2 / 3 · 返回值回到哪" />

      <main className="wrap">
        <div className="page-head">
          <div>
            <h1 className="page-title">{data.title}</h1>
            <p className="page-summary">{data.summary}</p>
          </div>
          <div className="scoreboard">
            <span className="score score-good">{fill(data.score.streak, { n: streak })}</span>
            <span className="score score-bad">{fill(data.score.wrong, { n: wrongCount })}</span>
          </div>
        </div>

        <Narration text={step.text} />

        <section className="stage" ref={stageRef}>
          <svg className="back-lines" ref={backLinesRef} aria-hidden="true"></svg>

          <div className="panel" ref={codePanelRef}>
            <div className="panel-head">代码<span className="code-hint">{data.codeHint}</span></div>
            <CodePanel
              lines={data.code}
              activeLine={step.line}
              sites={
                step.line === CALL_LINE
                  ? {
                      line: CALL_LINE,
                      items: [
                        { text: 'fib(n - 1)', active: step.site === 'left' },
                        { text: 'fib(n - 2)', active: step.site === 'right' },
                      ],
                    }
                  : null
              }
            />
          </div>

          <StackPanel
            ref={stackRef}
            stack={step.stack}
            stateLabel={stateLabel}
            shakeDepth={shakeDepth}
            showHint={showHint}
            askedDepth={step.ask ? step.ask.parentDepth : null}
          />

          <AssemblyPanel ref={asmRef} assembly={step.assembly} data={data.assembly} targetSlot={targetSlot} />
        </section>

        {step.ask && (
          <QuizPanel
            ask={step.ask}
            dataAsk={data.ask}
            dataCounter={data.counterExample}
            selected={selected}
            wrongOptionId={wrongOptionId}
            answered={answered}
            tryCount={tryCount}
            feedback={feedback}
            counterExampleVisible={counterExampleVisible}
            onSelect={selectOption}
            onConfirm={confirmAnswer}
            onCloseCounter={() => setCounterExampleVisible(false)}
          />
        )}

        <div className="controls">
          {!started && (
            <button type="button" className="btn-primary" title={fill(data.start.hint, { pace: PACE_SEC })} onClick={startDemo}>
              {data.start.button}
            </button>
          )}
          <button type="button" className="ghost" onClick={() => rebuild(currentN, { hint: true })}>
            从头开始
          </button>
          <button type="button" className="ghost" disabled={backDisabled} onClick={goPrevAsk}>
            回到上一题
          </button>
          <button type="button" className="ghost" onClick={toggleReplay}>
            {data.replay.button}
          </button>
          <span className="counter">{counterText}</span>
          <span className="run-flag" hidden={!running} title={data.start.runningTitle}>
            {data.start.running}
          </span>
          <ParamInput
            param={data.param}
            value={paramValue}
            onChange={(e) => setParamValue(e.target.value)}
            onBlur={commitParam}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
          />
          <label className="param switch">
            <input type="checkbox" checked={showHint} onChange={(e) => toggleHint(e.target.checked)} />
            <span>{data.hintToggle.label}</span>
          </label>
        </div>

        <p className="hint">{data.param.hint}</p>
        <p className="status" role="alert">{status}</p>

        <ReplayPanel open={replayOpen} returns={returns} data={data.replay} />
      </main>

      <div className="fly-layer" ref={flyLayerRef} aria-hidden="true"></div>

      <IndexNav current="/d2" />
    </>
  );
}