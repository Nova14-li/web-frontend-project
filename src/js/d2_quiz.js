/* ---------- 判定区：出题、指认位置、对错反馈（d2 独有） ---------- */

/** 选项渲染成「代码位置」而不是一句中文：学生读的是代码，不是描述 */
function renderOptions(options) {
  el.options.replaceChildren();
  options.forEach((option) => {
    const btn = make('button', 'option');
    btn.type = 'button';
    btn.dataset.option = option.id;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', 'false');

    const where = make('span', 'opt-where', option.where);
    const code = make('code', 'opt-code');

    // 数据里用 [[...]] 圈出「回到这里」的那一段，这里拆成标记
    option.code.split(/\[\[|\]\]/).forEach((piece, i) => {
      if (!piece) return;
      code.append(i % 2 ? make('em', '', piece) : document.createTextNode(piece));
    });

    btn.append(where, code);
    btn.addEventListener('click', () => selectOption(btn, option.id));
    el.options.append(btn);
  });
}

function renderQuiz(ask) {
  hideCounterExample(); // 换题时把上一题的反例撤掉
  quiz = { ask, answered: false, selected: null, tryCount: 0 };
  el.quiz.hidden = false;
  el.quizTopic.textContent = fill(data.ask.topic, { index: ask.index });
  el.quizCopy.textContent = fill(data.ask.copy, { child: ask.childN, value: ask.value });
  renderOptions(ask.options);

  el.confirm.disabled = false;
  el.feedback.textContent = '';
  el.feedback.className = 'feedback';
  el.status.textContent = data.ask.needAnswer;
}

function hideQuiz() {
  hideCounterExample();
  el.quiz.hidden = true;
  quiz = null;
  if (el.status.textContent === data.ask.needAnswer) el.status.textContent = '';
}

function selectOption(btn, id) {
  if (!quiz || quiz.answered) return;
  $$('.option', el.options).forEach((node) => {
    node.classList.toggle('selected', node === btn);
    node.setAttribute('aria-checked', String(node === btn));
    if (node !== btn) node.classList.remove('wrong'); // 上次选错的标记清掉，只留这一次的选择
  });
  quiz.selected = id;
}

/** 确认作答：对了放飞行，错了给一句解释；同一个知识误区连错两次就把正确答案标出来 */
function confirmAnswer() {
  if (!quiz || quiz.answered) return;

  const ask = quiz.ask;
  if (!quiz.selected) {
    el.feedback.textContent = data.ask.retry;
    el.feedback.className = 'feedback bad';
    return;
  }

  quiz.tryCount += 1;

  if (quiz.selected === ask.slot) {
    quiz.answered = true;
    hideCounterExample(); // 答对了，反例就该退场，别留在下面误导
    streak += 1;
    updateScore();
    el.confirm.disabled = true;
    el.feedback.textContent = ask.feedback.correct;
    el.feedback.className = 'feedback good';
    el.status.textContent = '';
    // 答对了才点亮目标槽——作答之前不标，才不会把答案圈给学生
    const slot = el.asm.querySelector(`.slot[data-side="${ask.slot}"]`);
    if (slot) slot.classList.add('target');
    // 飞行结束后由 fly() 把画面推到「槽位已填」那一步
    setTimeout(() => fly(ask), 420);
    return;
  }

  streak = 0;
  wrongCount += 1;
  updateScore();

  const wrongKey = quiz.selected === 'restart' ? 'restart' : quiz.selected === 'left' ? 'leftWrong' : 'rightWrong';
  el.feedback.textContent = ask.feedback[wrongKey];
  el.feedback.className = 'feedback bad';
  $(`[data-option="${quiz.selected}"]`, el.options).classList.add('wrong');

  if (quiz.selected === 'restart') {
    shakeFrame(ask);
    showCounterExample(ask);
  }
  if (quiz.tryCount >= 2) {
    // 连错两次就别再耗着了：把正确项标出来，但仍要用户自己点它、再确认
    $(`[data-option="${ask.slot}"]`, el.options).classList.add('reveal');
    el.feedback.textContent += ' ' + data.ask.reveal;
  }
  quiz.selected = null;
}

function shakeFrame(ask) {
  const node = el.stack.querySelector(`[data-depth="${ask.childDepth}"]`);
  if (!node) return;
  node.classList.add('shake');
  setTimeout(() => node.classList.remove('shake'), 720);
}

/* ---------- 「回到函数开头」的反例演示 ---------- */

function hideCounterExample() {
  clearTimeout(ceTimer);
  const old = $('.counter-example', el.quiz);
  if (old) old.remove();
}

/**
 * 反例：返回函数开头会发生什么。
 * 贴在判定区里（不做浮层），这样不会盖住正在讲解的栈帧和组装台；
 * 四行依次淡入，表现「重算 → 又回到开头」。
 */
function showCounterExample(ask) {
  hideCounterExample();
  const box = make('div', 'counter-example');
  box.append(make('span', 'badge ce-badge', data.counterExample.badge), make('h3', 'ce-title', data.counterExample.title));

  const list = make('ol', 'ce-lines');
  data.counterExample.lines.forEach((line, i) => {
    const item = make('li', '', fill(line, { k: ask.k }));
    item.style.animationDelay = `${i * 0.16}s`;
    list.append(item);
  });
  box.append(list);

  const close = make('button', 'ghost', '知道了');
  close.type = 'button';
  close.addEventListener('click', hideCounterExample);
  box.append(close);

  el.quiz.append(box); // 接在「确认」之后：确认按钮不上移，视线不用回头找
  ceTimer = setTimeout(hideCounterExample, 9000);
}