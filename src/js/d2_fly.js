/* ---------- 返回值飞行动画（从子帧飞进组装台空着的那一格） ---------- */

function prefersReducedMotion() {
  return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function fly(ask) {
  const from = el.stack.querySelector(`[data-depth="${ask.childDepth}"]`);
  const to = el.asm.querySelector('.slot.target');

  // 找不到落点（例如用户已经点走了）或系统要求减少动效：直接进下一步，不卡流程
  if (!from || !to || prefersReducedMotion() || !from.animate) {
    player.next();
    return;
  }

  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  const bubble = make('div', 'fly-bubble', String(ask.value));
  el.flyLayer.append(bubble);

  const w = bubble.offsetWidth;
  const h = bubble.offsetHeight;
  const x0 = a.left + a.width / 2 - w / 2;
  const y0 = a.top + a.height / 2 - h / 2;
  const x1 = b.left + b.width / 2 - w / 2;
  const y1 = b.top + b.height / 2 - h / 2;

  bubble.style.transform = `translate(${x0}px, ${y0}px)`;
  const anim = bubble.animate(
    [
      { transform: `translate(${x0}px, ${y0}px) scale(.8)`, opacity: 0 },
      { transform: `translate(${(x0 + x1) / 2}px, ${Math.min(y0, y1) - 34}px) scale(1.15)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${x1}px, ${y1}px) scale(.92)`, opacity: 1 },
    ],
    { duration: 640, easing: 'cubic-bezier(.4,.05,.2,1)' },
  );

  anim.onfinish = () => {
    bubble.remove();
    player.next(); // 进入「槽位已填」的那一步
  };
}