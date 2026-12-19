/* ---------- 回溯路径面板（d2 专属） ----------
 * 用 SVG 折线回顾整条返回链。replayGeom 布局、展开滚动、dash 走线动画
 * 都内聚在此，ref 不再外泄；open 为 false 时渲染 null。 */

import { Fragment, useEffect, useMemo, useRef } from 'react';
import { fill } from '../../lib/utils';

export default function ReplayPanel({ open, returns, data }) {
  const panelRef = useRef(null);
  const lineRef = useRef(null);

  const geom = useMemo(() => {
    if (!returns.length) return null;
    const colW = 128;
    const rowH = 54;
    const padX = 92;
    const padTop = 36;
    const maxDepth = Math.max(...returns.map((e) => e.depth));
    const width = Math.max(720, padX * 2 + returns.length * colW);
    const height = padTop + maxDepth * rowH + 64;
    const x = (i) => padX + i * colW;
    const y = (d) => padTop + d * rowH;
    const points = returns.map((e, i) => [x(i), y(e.depth)]);
    points.push([x(returns.length - 1), y(0)]);
    return { padX, padTop, maxDepth, width, height, points, x, y };
  }, [returns]);

  useEffect(() => {
    if (open) panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [open]);

  useEffect(() => {
    if (!open || !lineRef.current) return;
    const line = lineRef.current;
    const total = line.getTotalLength();
    line.style.strokeDasharray = total;
    line.style.strokeDashoffset = total;
    const raf = requestAnimationFrame(() => {
      line.style.transition = 'stroke-dashoffset 1.6s ease-in-out';
      line.style.strokeDashoffset = '0';
    });
    return () => cancelAnimationFrame(raf);
  }, [open, returns]);

  if (!open || !geom) return null;

  return (
    <section className="panel replay" ref={panelRef}>
      <div className="panel-head">回溯路径<span className="code-hint">{data.hint}</span></div>
      <div className="replay-body">
        <svg
          className="replay-svg"
          viewBox={`0 0 ${geom.width} ${geom.height}`}
          width={geom.width}
          height={geom.height}
          role="img"
          aria-label={data.head}
        >
          {Array.from({ length: geom.maxDepth }, (_, i) => i + 1).map((d) => (
            <Fragment key={d}>
              <line
                x1={geom.padX - 14}
                y1={geom.y(d)}
                x2={geom.width - 22}
                y2={geom.y(d)}
                className="replay-grid"
              />
              <text x={8} y={geom.y(d) + 4} className="replay-axis">
                {fill(data.depthLabel, { depth: d })}
              </text>
            </Fragment>
          ))}
          <text x={8} y={geom.y(0) + 4} className="replay-axis replay-axis-main">
            {data.main}
          </text>
          <polyline
            ref={lineRef}
            points={geom.points.map((p) => p.join(',')).join(' ')}
            className="replay-line"
            fill="none"
          />
          {returns.map((e, i) => {
            const [px, py] = geom.points[i];
            const [nx, ny] = geom.points[i + 1];
            const vertical = Math.abs(nx - px) < 24;
            return (
              <Fragment key={i}>
                <circle
                  cx={px}
                  cy={py}
                  r={5.5}
                  className={`replay-dot state-${e.slot}`}
                  style={{ animationDelay: `${i * 0.12}s` }}
                />
                <text x={px} y={py - 12} className="replay-node" style={{ animationDelay: `${i * 0.12}s` }}>
                  {fill(data.node, { n: e.fromN, value: e.value })}
                </text>
                <text
                  x={vertical ? px + 12 : (px + nx) / 2}
                  y={vertical ? (py + ny) / 2 + 4 : (py + ny) / 2 + 17}
                  className="replay-seg"
                  textAnchor={vertical ? 'start' : 'middle'}
                  style={{ animationDelay: `${i * 0.12 + 0.08}s` }}
                >
                  {e.slot === 'main' ? data.segmentMain : fill(data.segment, { line: e.line, side: e.sideShort })}
                </text>
              </Fragment>
            );
          })}
        </svg>
      </div>
    </section>
  );
}