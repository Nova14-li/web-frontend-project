/* ---------- 返回地址连线（栈帧「↩」牵到代码的对应行） ---------- */

/**
 * 返回地址连线：把「被问的那一层」卡上的「↩」牵到代码的对应行。
 *
 * 只画这一条——每层都画会在窄缝里挤成一根粗线，反而看不清。
 * 出题时才出现，正好回答「它回到哪一行」。
 * 根帧的返回地址在 main 里（这一页没有 main 的代码行），所以不牵线。
 */
function drawBackLines() {
  const box = el.stage.getBoundingClientRect();
  el.lines.setAttribute('width', Math.round(box.width));
  el.lines.setAttribute('height', Math.round(box.height));
  el.lines.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
  el.lines.replaceChildren();

  // 窄屏三栏塌成一栏，横跨半页的线只会添乱：这时靠帧上的「↩」文字
  if (!showHint || window.innerWidth <= 1000) return;

  const frame = el.stack.querySelector('.frame.is-asked');
  const panel = el.code.closest('.panel');
  const row = el.code.children[CALL_LINE - 1];
  if (!frame || !panel || !row) return;
  if (Number(frame.dataset.depth) <= 1) return; // 根帧返回的是 main，不是这一页里的某行

  const ret = frame.querySelector('.frame-ret'); // 连线的起点就是卡上那行「↩ 第3行 …」
  if (!ret) return;

  const retBox = ret.getBoundingClientRect();
  const rowBox = row.getBoundingClientRect();
  const panelBox = panel.getBoundingClientRect();

  const x0 = retBox.left - box.left - 4;
  const y0 = retBox.top - box.top + retBox.height / 2;
  const endX = panelBox.right - box.left - 5;
  const y1 = rowBox.top - box.top + rowBox.height / 2;
  const bend = Math.max(18, (x0 - endX) * 0.6);

  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', `M ${x0} ${y0} C ${x0 - bend} ${y0}, ${endX + bend} ${y1}, ${endX} ${y1}`);
  path.setAttribute('class', 'back-line');
  el.lines.append(path);

  const dot = document.createElementNS(SVG_NS, 'circle');
  dot.setAttribute('cx', endX);
  dot.setAttribute('cy', y1);
  dot.setAttribute('r', 4.5);
  dot.setAttribute('class', 'back-dot');
  el.lines.append(dot);
}