import { useEffect, useRef } from 'react';
import { MAX_N, CALLS } from './d3_calls';
import { fmt, compact, niceCeil, linearTicks } from './d3_format';
import { fill } from '../../lib/utils';

/* 调用次数 vs 栈深：Canvas 双曲线图（线性 / 对数双刻度），不引图表库 */
export default function ChartPanel({ n, mode, config }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return undefined;

    const draw = () => {
      const width = Math.max(320, wrap.clientWidth);
      const height = 220;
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
      const linearTop = niceCeil(Math.max(CALLS[n], 10));

      const x = (nn) => pad.l + ((nn - 1) / (MAX_N - 1)) * plotW;
      const y = (value) => {
        if (mode === 'log') {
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
      [1, 5, 10, 15, 20, 25, 30, 32].forEach((nn) => {
        const xx = x(nn);
        ctx.strokeStyle = '#f3f6fc';
        ctx.beginPath();
        ctx.moveTo(xx, pad.t);
        ctx.lineTo(xx, pad.t + plotH);
        ctx.stroke();
        ctx.fillStyle = '#98a4b8';
        ctx.textAlign = 'center';
        ctx.fillText(String(nn), xx, height - pad.b + 16);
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
      ctx.fillText(`${config.axisY}（${mode === 'log' ? '对数' : '线性'}）`, 0, 0);
      ctx.restore();

      /** 画一条序列：n 从 1 到 32 逐点连线 */
      const series = (getValue, color, lineWidth) => {
        ctx.beginPath();
        for (let nn = 1; nn <= MAX_N; nn += 1) {
          const px = x(nn);
          const py = y(getValue(nn));
          if (nn === 1) ctx.moveTo(px, py);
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
      series((nn) => CALLS[nn], '#d98b1c', 2.6); // 调用次数：指数
      series((nn) => nn, '#2b4573', 2.4);        // 栈深：线性
      ctx.restore();

      // 当前 n 的游标
      const cx = x(n);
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

      const callsY = dot(CALLS[n], '#d98b1c');
      const depthY = dot(n, '#2b4573');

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
      label(fill(config.cursorCalls, { value: fmt(CALLS[n]) }), cx + 10, callsY - 34, '#b8690a');
      label(fill(config.cursorDepth, { n }), cx + 10, depthY + 14, '#2b4573');
    };

    draw();

    const ro = new ResizeObserver(draw);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [n, mode, config]);

  return (
    <div className="chart-wrap" ref={wrapRef}>
      <canvas ref={canvasRef} />
    </div>
  );
}