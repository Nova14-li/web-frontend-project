/* ---------- 1. 生成整条「执行 + 判定」序列（d2 独有） ----------
 * 由 src/js/d2_buildTrace.js 迁移而来；原版依赖全局 data 与全局 fill，
 * React 版改为显式传入 data，fill 从公共工具函数导入。 */

import { fill } from '../../lib/utils';

const CALL_LINE = 3;

/** 按步骤 id 从 JSON 的 steps 里查模板；只被 buildTrace 使用，跟着它一起搬过来 */
const stepById = (data, id) => data.steps.find((s) => s.id === id);

/**
 * 模拟 fib(n)，把每次入栈、等待、返回都记成一条步骤；
 * 每次「子调用把值交回父层」之前额外插一条判定题步骤。
 *
 * 与 d1 的关键差别：d2 的每一步除了栈快照，还要带上「组装台此刻画哪一条式子」，
 * 因为这一页只画一条正在组装的式子，而不是把整座栈再列一遍。
 *
 * @param {object} data d2.json 解析后的数据
 * @param {number} n 递归参数
 * @returns {{steps: Array, returns: Array, calls: number}}
 */
export function buildTrace(data, n) {
  const byId = (id) => stepById(data, id);
  const out = [];
  const stack = [];
  const events = [];
  let askIndex = 0;
  let calls = 0;

  const copyStack = () => stack.map((f) => ({ ...f }));

  /**
   * 组装台画哪一帧：
   * 栈顶就是这一屏的主角；但如果栈顶刚算完一个基线值（a/b 都还是空），
   * 真正该看的是等它的父帧——那个值正要落进父帧的槽里。
   */
  const focusFrame = () => {
    const top = stack[stack.length - 1];
    if (!top) return null;
    if (top.state === 'done' && top.a == null && stack.length > 1) return stack[stack.length - 2];
    return top;
  };

  /**
   * 把焦点帧拼成一条式子。
   * 这里不标「哪个槽要填」——那是答案；等用户指对了，由 confirmAnswer 点亮再投递。
   */
  const assemblyOf = (force = null) => {
    const f = force || focusFrame();
    if (!f) return null;

    return {
      n: f.n,
      depth: f.depth,
      a: f.a,
      b: f.b,
      state: f.state,
      value: f.value,
      note: f.note, // 这一帧自己的状态说明，卡片上和组装台上说的是同一件事
      more: stack.indexOf(f), // 比它更浅、还在等的层数
    };
  };

  const push = (id, vars, { ask = null } = {}) => {
    const tpl = byId(id);
    out.push({
      line: tpl.line,
      site: tpl.site ?? null,      // 当前正在执行哪一处调用点，用来在代码行里划下划线
      text: fill(tpl.text, vars),
      stack: copyStack(),
      // 出题时子帧还挂在栈顶，但题目问的是父帧的槽，所以焦点要显式指定
      assembly: assemblyOf(ask ? stack[stack.length - 2] : null),
      ask,
    });
  };

  /** 插一道判定题：子帧刚算出 value，问它该回到代码的哪一处 */
  function ask(k, depth, value, slot, childN) {
    askIndex += 1;

    // 子帧先标成已返回，卡片上显示 return value，但留在栈里等判定
    const child = stack[stack.length - 1];
    child.state = 'done';
    child.value = value;

    const side = slot === 'left' ? '加号左边' : '加号右边';
    const slotName = slot === 'left' ? data.assembly.aLabel : data.assembly.bLabel;
    const vars = { k, value, child: childN, line: CALL_LINE, side, slotName };

    // 选项顺序按题号轮换：正确项的位置会变，避免记位置蒙对
    const ids = data.options.map((o) => o.id);
    const shift = (askIndex - 1) % ids.length;
    const options = ids.slice(shift).concat(ids.slice(0, shift)).map((id) => {
      const option = data.options.find((item) => item.id === id);
      return {
        id,
        where: fill(data.optionWhere, { line: option.line, label: option.label }),
        code: option.code,
      };
    });

    push('ask', { child: childN, value }, {
      ask: {
        index: askIndex, k, value, childN, slot, side, slotName, line: CALL_LINE,
        childDepth: depth + 1,
        parentDepth: depth,
        options,
        feedback: {
          correct: fill(data.ask.feedback.correct, vars),
          restart: fill(data.ask.feedback.restart, vars),
          leftWrong: fill(data.ask.feedback.leftWrong, vars),
          rightWrong: fill(data.ask.feedback.rightWrong, vars),
        },
      },
    });

    events.push({ fromN: childN, toN: k, value, slot, side, sideShort: slot === 'left' ? '加号左边' : '加号右边', line: CALL_LINE, depth: depth + 1 });
  }

  // 真递归：与代码逐行对应；弹栈动作交给调用方（判完、填槽之后再弹）
  function fib(k, ret, depth) {
    calls += 1;

    const frame = {
      n: k, depth, a: null, b: null, value: null, state: 'run', ret, pending: null,
      note: fill(data.frame.noteEnter, {}),
    };
    stack.push(frame);
    push(depth === 1 ? 'enter' : 'push', { n: k, depth, ret });

    // 基线
    if (k <= 1) {
      frame.state = 'done';
      frame.value = k;
      frame.note = fill(data.frame.noteBase, { value: k });
      push('base', { n: k, value: k });
      return k;
    }

    // 左槽 fib(k-1)
    frame.state = 'wait';
    frame.pending = k - 1;
    frame.note = fill(data.frame.noteWaitLeft, { m: k - 1 });
    push('callLeft', { n: k, m: k - 1 });

    const a = fib(k - 1, data.frame.retLeft, depth + 1);
    ask(k, depth, a, 'left', k - 1);
    frame.a = a;
    stack.pop(); // 判定完成，子帧出栈
    frame.state = 'run';
    frame.pending = null;
    frame.note = fill(data.frame.noteFillLeft, { a, m: k - 2 });
    push('fillLeft', { n: k, m: k - 1, m2: k - 2, value: a });

    // 右槽 fib(k-2)
    frame.state = 'wait';
    frame.pending = k - 2;
    frame.note = fill(data.frame.noteWaitRight, { a, m: k - 2 });
    push('callRight', { n: k, m: k - 2, a });

    const b = fib(k - 2, data.frame.retRight, depth + 1);
    ask(k, depth, b, 'right', k - 2);
    frame.b = b;
    stack.pop();
    frame.state = 'run';
    frame.pending = null;
    frame.note = fill(data.frame.noteFillRight, { a, b });
    push('fillRight', { n: k, a, b });

    const sum = a + b;
    frame.state = 'done';
    frame.value = sum;
    frame.note = fill(data.frame.noteSum, { a, b, sum });
    push('sum', { n: k, a, b, sum });
    return sum;
  }

  const result = fib(n, data.frame.retMain, 1);
  stack.pop(); // 根帧也出栈

  const doneTpl = byId('done');
  out.push({
    line: doneTpl.line,
    site: null,
    text: fill(doneTpl.text, { n, value: result, calls, asks: askIndex }),
    stack: [],
    assembly: null,
    ask: null,
  });
  events.push({ fromN: n, toN: null, value: result, slot: 'main', side: '', sideShort: '', line: CALL_LINE, depth: 1 });

  return { steps: out, returns: events, calls, maxDepth: n };
}