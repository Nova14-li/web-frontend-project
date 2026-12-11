/* ---------- 回溯路径回放（SVG 折线，从最深帧依次回到 main） ---------- */

function svgNode(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
  return node;
}

/**
 * 画回溯路径：横轴是返回的先后顺序，纵轴是栈深。
 * 折线从最深的一层开始，每返回一次就向上抬一层，最后落到 main。
 */
function drawReplay() {
  el.replayBody.replaceChildren();
  if (!returns.length) return;

  const colW = 128;
  const rowH = 54;
  const padX = 92;
  const padTop = 36;
  const maxDepth = Math.max(...returns.map((e) => e.depth));
  const width = Math.max(720, padX * 2 + returns.length * colW);
  const height = padTop + maxDepth * rowH + 64;

  const x = (i) => padX + i * colW;
  const y = (depth) => padTop + depth * rowH;

  const svg = svgNode('svg', {
    viewBox: `0 0 ${width} ${height}`,
    width,
    height,
    class: 'replay-svg',
    role: 'img',
    'aria-label': data.replay.head,
  });

  // 层刻度：main 在最上，第 maxDepth 层在最下
  for (let d = 1; d <= maxDepth; d += 1) {
    svg.append(svgNode('line', { x1: padX - 14, y1: y(d), x2: width - 22, y2: y(d), class: 'replay-grid' }));
    const label = svgNode('text', { x: 8, y: y(d) + 4, class: 'replay-axis' });
    label.textContent = fill(data.replay.depthLabel, { depth: d });
    svg.append(label);
  }
  const mainLabel = svgNode('text', { x: 8, y: y(0) + 4, class: 'replay-axis replay-axis-main' });
  mainLabel.textContent = data.replay.main;
  svg.append(mainLabel);

  // 折线顶点：每个返回事件的起点；最后补一个 main 的落点
  const points = returns.map((e, i) => [x(i), y(e.depth)]);
  points.push([x(returns.length - 1), y(0)]);

  const line = svgNode('polyline', {
    points: points.map((p) => p.join(',')).join(' '),
    class: 'replay-line',
    fill: 'none',
  });
  svg.append(line);

  // 每个顶点：一个圆点 + 「谁返回了什么」，以及到下一层的段标签
  returns.forEach((e, i) => {
    const [px, py] = points[i];
    const dot = svgNode('circle', { cx: px, cy: py, r: 5.5, class: `replay-dot state-${e.slot}` });
    dot.style.animationDelay = `${i * 0.12}s`;
    svg.append(dot);

    const node = svgNode('text', { x: px, y: py - 12, class: 'replay-node' });
    node.textContent = fill(data.replay.node, { n: e.fromN, value: e.value });
    node.style.animationDelay = `${i * 0.12}s`;
    svg.append(node);

    const [nx, ny] = points[i + 1];
    const vertical = Math.abs(nx - px) < 24;
    const seg = svgNode('text', {
      x: vertical ? px + 12 : (px + nx) / 2,
      y: vertical ? (py + ny) / 2 + 4 : (py + ny) / 2 + 17,
      class: 'replay-seg',
      'text-anchor': vertical ? 'start' : 'middle',
    });
    seg.textContent = e.slot === 'main'
      ? data.replay.segmentMain
      : fill(data.replay.segment, { line: e.line, side: e.sideShort });
    seg.style.animationDelay = `${i * 0.12 + 0.08}s`;
    svg.append(seg);
  });

  el.replayBody.append(svg);

  // 折线用 dash 动画「走」一遍：长度要等插入文档后才量得到
  const total = line.getTotalLength();
  line.style.strokeDasharray = total;
  line.style.strokeDashoffset = total;
  requestAnimationFrame(() => {
    line.style.transition = 'stroke-dashoffset 1.6s ease-in-out';
    line.style.strokeDashoffset = 0;
  });
}