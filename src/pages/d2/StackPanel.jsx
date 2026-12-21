/* ---------- 调用栈面板（d2 专属） ----------
 * 渲染调用栈帧。stackRef 需要被 D2.jsx 的 drawBackLines()/fly() 用来定位
 * `.frame.is-asked` 与 `[data-depth]`，因此用 forwardRef 把 ref 透传到 `.stack`。 */

import { forwardRef } from 'react';

const StackPanel = forwardRef(function StackPanel({ stack, stateLabel, shakeDepth, showHint, askedDepth }, ref) {
  return (
    <div className="panel">
      <div className="panel-head">调用栈<span>栈深 {stack.length} 层</span></div>
      <ul className={`stack${showHint ? '' : ' no-hint'}`} ref={ref}>
        {stack.map((frame, idx) => {
          const isTop = idx === stack.length - 1;
          const isAsked = askedDepth != null && frame.depth === askedDepth;
          const shaking = frame.depth === shakeDepth;
          return (
            <li
              key={frame.depth}
              className={`frame state-${frame.state}${isTop ? ' top' : ''}${isAsked ? ' is-asked' : ''}${shaking ? ' shake' : ''}`}
              data-depth={frame.depth}
              data-state={frame.state}
              style={{ '--h': String(210 + idx * 8), '--l': String(97 - idx * 2) }}
            >
              <div className="frame-head">
                <b>{`fib(n=${frame.n})`}</b>
                <span className="badge">{stateLabel(frame.state)}</span>
              </div>
              <p className="frame-note">{frame.note}</p>
              <p className="frame-ret">{`返回到：${frame.ret}`}</p>
              {frame.state === 'done' && frame.value != null && (
                <p className="frame-value">{`return ${frame.value}`}</p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
});

export default StackPanel;