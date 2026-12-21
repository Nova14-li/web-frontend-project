/* ---------- 组装台面板（d2 专属） ----------
 * 演示返回值如何拼装成父调用的结果。asmRef 需要被 D2.jsx 的 fly() 用来定位
 * `.slot.target`，因此用 forwardRef 把 ref 透传到 `.assembly` 容器。 */

import { forwardRef } from 'react';
import { fill } from '../../lib/utils';

const AssemblyPanel = forwardRef(function AssemblyPanel({ assembly, data, targetSlot }, ref) {
  return (
    <div className="panel">
      <div className="panel-head">算式进度<span className="code-hint">{data.hint}</span></div>
      <div className="assembly" ref={ref}>
        {!assembly ? (
          <p className="asm-idle">{data.idle}</p>
        ) : (
          <>
            <div className="asm-head">
              <b>{`fib(n=${assembly.n})`}</b>
              <span className="asm-depth">{fill(data.depth, { depth: assembly.depth })}</span>
            </div>
            <div className="asm-eq">
              <span className="asm-lhs">{`fib(${assembly.n})`}</span>
              <span className="asm-eq-sign">=</span>
              <span
                className={`slot${assembly.a == null ? ' wait' : ' filled'}${targetSlot === 'left' ? ' target' : ''}`}
                data-side="left"
              >
                <i>{data.aLabel}</i>
                <b>{assembly.a == null ? data.waiting : String(assembly.a)}</b>
              </span>
              <span className="asm-plus">+</span>
              <span
                className={`slot${assembly.b == null ? ' wait' : ' filled'}${targetSlot === 'right' ? ' target' : ''}`}
                data-side="right"
              >
                <i>{data.bLabel}</i>
                <b>{assembly.b == null ? data.waiting : String(assembly.b)}</b>
              </span>
              {assembly.state === 'done' && assembly.value != null && (
                <>
                  <span className="asm-eq-sign">=</span>
                  <span className="asm-result">{String(assembly.value)}</span>
                </>
              )}
            </div>
            <p className="asm-note">{assembly.note}</p>
            {assembly.more > 0 && (
              <p className="asm-more">{fill(data.more, { n: assembly.more })}</p>
            )}
          </>
        )}
      </div>
    </div>
  );
});

export default AssemblyPanel;