import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import Topbar from '../../components/Topbar';
import IndexNav from '../../components/IndexNav';
import Narration from '../../components/Narration';
import CodePanel from '../../components/CodePanel';
import PlayerControls from '../../components/PlayerControls';
import ParamInput from '../../components/ParamInput';
import { usePlayer } from '../../hooks/usePlayer';
import { usePersist } from '../../hooks/usePersist';
import { loadData, clamp } from '../../lib/utils';
import { buildTrace } from './d1_buildTrace';
import './d1.css';

const DATA_FILE = 'data/d1.json';
const DATA_URL = './data/d1.json'; // public/ 目录由 Vite 挂到站点根路径
const PLAY_INTERVAL = 800; // 播放时每步停留毫秒数，只影响节奏，不影响结果

export default function D1() {
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [steps, setSteps] = useState([]);
  const [currentN, setCurrentN] = useState(3);
  const [paramValue, setParamValue] = useState('3');
  const [status, setStatus] = useState('');
  const [openDepths, setOpenDepths] = useState(() => new Set());

  const { load, goTo, next, prev, play, pause, toggle, index, totalSteps, playing } =
    usePlayer({ interval: PLAY_INTERVAL });
  const { load: readPersist, save: writePersist } = usePersist('d1');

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

  /* ---------- 2. 数据就绪后按上次取的 n 生成序列、恢复进度 ---------- */
  useEffect(() => {
    if (!data) return;
    const saved = readPersist();
    const n = clamp(saved.n ?? data.param.default, data.param.min, data.param.max);
    const newSteps = buildTrace(data, n);
    setSteps(newSteps);
    setCurrentN(n);
    setParamValue(String(n));
    load(newSteps.length);
    if (saved.step != null) {
      goTo(clamp(saved.step, 0, newSteps.length - 1));
    }
  }, [data, load, goTo, readPersist]);

  /* ---------- 3. 记住本次进度（原 renderStep 里的 savePersist） ---------- */
  useEffect(() => {
    if (steps.length) writePersist({ step: index });
  }, [index, steps.length, writePersist]);

  /* ---------- 4. 换 n：整条序列重新生成，并从第 1 步开始 ---------- */
  const rebuild = useCallback(
    (n) => {
      const newSteps = buildTrace(data, n);
      setSteps(newSteps);
      setCurrentN(n);
      setParamValue(String(n));
      load(newSteps.length);
      writePersist({ n });
    },
    [data, load, writePersist],
  );

  /* ---------- 5. 图例：「状态 → 中文名」映射（帧徽章直接复用） ---------- */
  const labels = useMemo(() => {
    const map = {};
    (data?.legend || []).forEach(({ state, label }) => {
      map[state] = label;
    });
    return map;
  }, [data]);

  /* ---------- 6. 参数提交与校验（对应原 input 的 change 事件） ---------- */
  const commitParam = useCallback(() => {
    if (!data) return;
    const n = Number(paramValue);
    const { min, max } = data.param;
    if (!Number.isInteger(n) || n < min || n > max) {
      setParamValue(String(currentN));
      setStatus(`n 需要是 ${min} 到 ${max} 之间的整数，已恢复为上一次的值。`);
      return;
    }
    setStatus('');
    rebuild(n);
  }, [data, paramValue, currentN, rebuild]);

  /* ---------- 7. 帧快照展开/收起；换步时清掉（与原版重绘 DOM 一致） ---------- */
  useEffect(() => {
    setOpenDepths(new Set());
  }, [index]);

  const toggleFrame = useCallback((depth) => {
    setOpenDepths((prev) => {
      const nextSet = new Set(prev);
      if (nextSet.has(depth)) nextSet.delete(depth);
      else nextSet.add(depth);
      return nextSet;
    });
  }, []);

  /* ---------- 8. 加载失败 / 加载中 ---------- */
  if (loadError) {
    return (
      <>
        <Topbar tag="难点 1 / 3 · 独立栈帧" />
        <main className="wrap d1">
          <p className="status error" role="alert">
            页面内容没有加载成功（错误信息：{loadError.message}）。请刷新页面重试；如果你是在浏览器里直接打开本地文件，请改为通过网站地址访问；仍然不行请联系老师。
          </p>
        </main>
        <IndexNav current="/d1" />
      </>
    );
  }

  if (!data || steps.length === 0) {
    return (
      <>
        <Topbar tag="难点 1 / 3 · 独立栈帧" />
        <main className="wrap d1">
          <p className="status">正在加载，请稍候…</p>
        </main>
        <IndexNav current="/d1" />
      </>
    );
  }

  const step = steps[index];

  return (
    <>
      <Topbar tag="难点 1 / 3 · 独立栈帧" />

      <main className="wrap d1">
        <h1 className="page-title">{data.title}</h1>
        <p className="page-summary">{data.summary}</p>

        <Narration text={step.text} />

        <section className="stage">
          {/* 左：代码区，下方紧凑排图例与控件 */}
          <div className="col">
            <div className="panel">
              <div className="panel-head">
                代码<span className="code-hint" title={data.codeHint}>{data.codeHint}</span>
              </div>
              <CodePanel lines={data.code} activeLine={step.line} call={step.call} />
            </div>

            {/* 图例：三色对应三种帧状态 */}
            <div className="legend">
              {data.legend.map(({ state, label }) => (
                <span key={state} className={`chip state-${state}`}>{label}</span>
              ))}
            </div>

            {/* 控件栏与参数区 */}
            <div className="controls">
              <PlayerControls
                playing={playing}
                index={index}
                total={totalSteps}
                counter={`第 ${index + 1} / ${totalSteps} 步`}
                onPlay={toggle}
                onPrev={() => {
                  pause();
                  prev();
                }}
                onNext={() => {
                  pause();
                  next();
                }}
                onReset={() => {
                  pause();
                  goTo(0);
                  setStatus('');
                }}
              />
              <ParamInput
                param={data.param}
                value={paramValue}
                onChange={(e) => setParamValue(e.target.value)}
                onBlur={commitParam}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur();
                }}
              />
            </div>

            <p className="hint">{data.param.hint}</p>
          </div>

          {/* 右：调用栈区，帧由当前 step 的 stack 生成 */}
          <div className="panel">
            <div className="panel-head">调用栈<span>栈深 {step.stack.length} 层</span></div>
            <ul className="stack">
              {step.stack.map((frame, depth) => {
                const isTop = depth === step.stack.length - 1;
                const open = openDepths.has(depth);
                return (
                  <li
                    key={depth}
                    className={`frame state-${frame.state}${isTop ? ' top' : ''}${open ? ' open' : ''}`}
                    style={{ '--h': String(210 + depth * 8), '--l': String(97 - depth * 2) }}
                    tabIndex={0}
                    role="button"
                    onClick={() => toggleFrame(depth)}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter' && e.key !== ' ') return;
                      e.preventDefault();
                      toggleFrame(depth);
                    }}
                  >
                    <div className="frame-head">
                      <b>{`fib(n=${frame.n})`}</b>
                      <span className="badge">{labels[frame.state] || frame.state}</span>
                    </div>
                    <p className="frame-note">{frame.note}</p>
                    <p className="frame-ret">{`返回到：${frame.ret}`}</p>
                    <div className="frame-snap">
                      <p className="snap-title">{data.frame.snapTitle}</p>
                      <dl className="snap-list">
                        {(data.frame.snapVars || []).map(({ key, label }) => {
                          const value = frame.vars[key];
                          return (
                            <Fragment key={key}>
                              <dt>{label}</dt>
                              <dd>{value === undefined ? data.frame.snapPending : String(value)}</dd>
                            </Fragment>
                          );
                        })}
                      </dl>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <p className="status" role="alert">{status}</p>
      </main>

      <IndexNav current="/d1" />
    </>
  );
}