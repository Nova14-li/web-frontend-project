/* ---------- 1. 代码区：两处调用点常驻包在 span 里，好让连线有落点 ---------- */

const CALL_SITES = [
  { site: 'left', text: 'fib(n - 1)' },
  { site: 'right', text: 'fib(n - 2)' },
];

/**
 * 重画代码区：整行高亮交给公共面板，本页只在其上叠「调用点」。
 * 两处调用点永远包着 span（返回地址的连线以它们为锚），
 * 正在执行的那一处再加 .now——这是 d2 自己的装饰，d1 用的是虚线框。
 */
function paintCode(line, activeSite) {
  const row = codePanel.paint(line); // 顺带把上一页留下的行内标记复位

  if (!row || line !== CALL_LINE) return;

  const body = row.firstElementChild;
  const raw = row.dataset.text;
  const parts = [];
  let cursor = 0;
  CALL_SITES.forEach(({ site, text }) => {
    const at = raw.indexOf(text, cursor);
    if (at < 0) return;
    if (at > cursor) parts.push(document.createTextNode(raw.slice(cursor, at)));
    const span = make('span', site === activeSite ? 'site now' : 'site', text);
    span.dataset.site = site;
    parts.push(span);
    cursor = at + text.length;
  });
  if (cursor < raw.length) parts.push(document.createTextNode(raw.slice(cursor)));
  body.replaceChildren(...parts);
}

/* ---------- 2. 画面：栈帧、组装台 ---------- */

const stateLabel = (state) => data.states[state] || state;

/** 栈帧：每张卡上单列一行返回地址，被问的那一层额外标一下 */
function renderStack(frames, ask) {
  el.stack.classList.toggle('no-hint', !showHint);
  el.stack.replaceChildren();

  frames.forEach((frame, idx) => {
    const li = make('li', `frame state-${frame.state}`);
    li.dataset.depth = frame.depth; // 飞行动画与连线都按深度定位
    li.dataset.state = frame.state;
    if (idx === frames.length - 1) li.classList.add('top');
    if (ask && frame.depth === ask.parentDepth) li.classList.add('is-asked');
    li.style.setProperty('--h', 210 + idx * 8);
    li.style.setProperty('--l', 97 - idx * 2);

    const head = make('div', 'frame-head');
    head.append(
      make('b', '', `fib(n=${frame.n})`),
      make('span', 'badge', stateLabel(frame.state)),
    );
    li.append(head, make('p', 'frame-note', frame.note), make('p', 'frame-ret', `↩ ${frame.ret}`));
    if (frame.state === 'done' && frame.value != null) {
      li.append(make('p', 'frame-value', `return ${frame.value}`));
    }
    el.stack.append(li);
  });
}

/** 一个槽位小方块：有值填数字，没值写「待填」；side 用来在投递时点亮目标槽 */
function slotChip(side, label, value) {
  const chip = make('span', 'slot');
  if (value == null) chip.classList.add('wait');
  else chip.classList.add('filled');
  chip.dataset.side = side;
  chip.append(make('i', '', label), make('b', '', value == null ? data.assembly.waiting : String(value)));
  return chip;
}

/** 组装台：只有一条式子，槽位就摆在眼前，返回值直接飞进空着的那一格 */
function renderAssembly(a) {
  el.asm.replaceChildren();
  if (!a) {
    el.asm.append(make('p', 'asm-idle', data.assembly.idle));
    return;
  }

  const head = make('div', 'asm-head');
  head.append(
    make('b', '', `fib(n=${a.n})`),
    make('span', 'asm-depth', fill(data.assembly.depth, { depth: a.depth })),
  );

  const eq = make('div', 'asm-eq');
  eq.append(
    make('span', 'asm-lhs', `fib(${a.n})`),
    make('span', 'asm-eq-sign', '='),
    slotChip('left', data.assembly.aLabel, a.a),
    make('span', 'asm-plus', '+'),
    slotChip('right', data.assembly.bLabel, a.b),
  );
  // 两槽填满、本层算完：式子的结尾补上结果，组装台就真的「组装完成」了
  if (a.state === 'done' && a.value != null) {
    eq.append(make('span', 'asm-eq-sign', '='), make('span', 'asm-result', String(a.value)));
  }

  el.asm.append(head, eq, make('p', 'asm-note', a.note));
  if (a.more > 0) el.asm.append(make('p', 'asm-more', fill(data.assembly.more, { n: a.more })));
}

/* ---------- 3. 计分与进度 ---------- */

function updateScore() {
  el.streak.textContent = fill(data.score.streak, { n: streak });
  el.wrong.textContent = fill(data.score.wrong, { n: wrongCount });
  savePersist('d2', { streak, wrong: wrongCount });
}

/** 进度按「第几次返回判定」算，不按步骤算——这一页的单位是判定，不是步 */
function updateProgress() {
  const before = steps.filter((s, i) => s.ask && i < player.index).length;
  const onAsk = steps[player.index] && steps[player.index].ask ? 1 : 0;
  el.counter.textContent = fill(data.score.progress, { done: before + onAsk, total: askTotal });
}

/* ---------- 4. 每步渲染：程序自己往下跑，到 return 点停住 ---------- */

/** 停掉自动推进，并把「运行中」标记熄掉 */
function stopAuto() {
  clearTimeout(autoTimer);
  autoTimer = null;
  el.runFlag.hidden = true;
}

function scheduleAuto() {
  clearTimeout(autoTimer);
  autoTimer = setTimeout(() => {
    autoTimer = null;
    el.runFlag.hidden = true;
    if (player.index >= steps.length - 1) return;
    player.next();
  }, AUTO_MS);
  el.runFlag.hidden = false; // 有定时器在跑 = 程序正在自己往下走
}

function renderStep(i) {
  const step = steps[i];
  if (!step) return;
  const atEnd = i === steps.length - 1;

  el.narration.textContent = step.text;
  paintCode(step.line, step.site);
  renderStack(step.stack, step.ask);
  renderAssembly(step.assembly);
  el.depth.textContent = `栈深 ${step.stack.length}`;
  updateProgress();

  // 「回到上一题」：本题之前还有判定就可用
  el.backBtn.disabled = !steps.slice(0, i).some((s) => s.ask);

  if (step.ask) {
    stopAuto();                // 到 return 点：停下来，等人作答
    renderQuiz(step.ask);
  } else {
    hideQuiz();
    // 没按「开始」就停在第 1 步；按过之后，没到卡点就继续往下跑
    if (atEnd || !started) stopAuto();
    else scheduleAuto();
  }

  // 连线要等布局落定才量得到坐标
  requestAnimationFrame(drawBackLines);
  savePersist('d2', { step: i }); // 进度每进一步都记一次
}