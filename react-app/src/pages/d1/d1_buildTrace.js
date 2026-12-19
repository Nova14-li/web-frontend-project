import { fill } from '../../lib/utils';

/* ---------- 按 n 生成整条调用序列（d1 独有） ----------
 * 由 d1_buildTrace.js 迁移而来；原版依赖全局 data / fill，
 * React 版改为显式传入 data，fill 从公共工具函数导入。 */

/** 按步骤 id 从 JSON 的 steps 里查模板；只被 buildTrace 使用 */
const stepById = (data, id) => data.steps.find((s) => s.id === id);

/**
 * 模拟 fib(n) 的执行，把「每发生一件事」记成一条步骤快照。
 * 每步存完整栈快照，渲染端只管照着画，因此单步回退天然成立。
 *
 * 快照字段：line（高亮行号）、text（解说）、call（即将执行的调用）、stack（栈底 → 栈顶）
 * 帧字段：  n（本层的参数）、state（run/wait/done）、note（局部状态）、ret（返回地址）、
 *           vars（本层局部变量快照：n / a / b，槽位没算出前为 undefined）
 *
 * @param {object} data 整份 JSON（模板都从这里取）
 * @param {number} n 递归参数
 * @returns {Array} 步骤数组
 */
export function buildTrace(data, n) {
  const byId = (id) => stepById(data, id);
  const out = [];
  const stack = [];

  const snap = (id, vars) => {
    const tpl = byId(id);
    out.push({
      line: tpl.line,
      text: fill(tpl.text, vars),
      call: tpl.call, // 该步「即将执行」的调用表达式，模板里没写就是 undefined
      stack: stack.map((f) => ({ ...f, vars: { ...f.vars } })), // 帧和 vars 都复制，避免后续改动污染历史快照
    });
  };

  let calls = 0; // 累计调用次数
  let maxDepth = 0; // 最大栈深

  // 真递归：与讲解的算法一一对应，压栈/弹栈就是数组 push/pop
  function fib(k, ret, depth) {
    calls += 1;
    maxDepth = Math.max(maxDepth, depth);

    // 入栈：这一层的 n 是独立的一份拷贝；vars 记本层变量，a / b 两个槽等子调用返回后再填
    const frame = {
      n: k,
      state: 'run',
      note: fill(data.frame.noteEnter, { n: k }),
      ret,
      vars: { n: k }, // 参数 n 一开始就有值，a / b 还没算，渲染时显示「未计算」
    };
    stack.push(frame);
    snap(depth === 1 ? 'enter' : 'push', { n: k, depth });

    // 基线：n <= 1 直接返回，不再往下递归
    if (k <= 1) {
      frame.state = 'done';
      frame.note = fill(data.frame.noteBase, { n: k });
      snap('base', { n: k });
      stack.pop();
      return k;
    }

    // 先算左槽 fib(k-1)，本层转入等待
    frame.state = 'wait';
    frame.note = fill(data.frame.noteWaitLeft, { m: k - 1 });
    snap('test', { n: k, m: k - 1 });
    const a = fib(k - 1, fill(data.frame.retLeft, { line: byId('test').line }), depth + 1);
    frame.vars.a = a; // 左槽算出来了，写进本层变量快照

    // 左槽回来：本层恢复执行，接着算右槽 fib(k-2)
    frame.state = 'run';
    frame.note = fill(data.frame.noteWaitRight, { a, m: k - 2 });
    snap('backLeft', { m: k - 1, value: a, n: k, r: k - 2 });
    frame.state = 'wait';
    const b = fib(k - 2, fill(data.frame.retRight, { line: byId('test').line }), depth + 1);
    frame.vars.b = b; // 右槽也算出来了，本层变量快照两槽齐全

    // 右槽也回来：两槽齐全，求和后弹栈
    frame.state = 'run';
    frame.note = fill(data.frame.noteBackRight, { b });
    snap('backRight', { m: k - 2, value: b, n: k });

    const sum = a + b;
    frame.state = 'done';
    frame.note = fill(data.frame.noteSum, { a, b, sum });
    snap('sum', { n: k, a, b, sum });
    stack.pop();
    return sum;
  }

  const result = fib(n, data.frame.retFirst, 1);
  // 收尾：栈空，回到 main
  out.push({
    line: byId('done').line,
    text: fill(byId('done').text, { n, sum: result, depth: maxDepth, calls }),
    stack: [],
  });
  return out;
}