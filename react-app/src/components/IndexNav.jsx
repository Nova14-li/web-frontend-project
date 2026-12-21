import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

/* ---------- 索引页签：点按展开目录，按住可贴着页面四边拖动 ----------
 * 位置用「停靠边 + 沿边比例」记录：
 * - 左 / 右边：页签竖排，上下拖动，目录向页面内侧横向弹出；
 * - 上 / 下边：页签横排，左右拖动，目录向页面内侧纵向弹出。
 * 拖动时吸附到离指针最近的一条边；靠近角落并继续拖动即可自然换边。
 * 初始位置固定在右上角，目录向下弹出；位置不持久化，刷新后仍回到右上角。 */

const LINKS = [
  { id: '/', href: '#/', label: '首页' },
  { id: '/d1', href: '#/d1', label: '难点 1 · 独立栈帧' },
  { id: '/d2', href: '#/d2', label: '难点 2 · 返回值回到哪' },
  { id: '/d3', href: '#/d3', label: '难点 3 · 调用次数与栈深' },
];

const EDGES = ['top', 'right', 'bottom', 'left'];
const EDGE_GAP = 10; // 目录面板与页签之间的间隙
const VIEWPORT_GUTTER = 12; // 目录面板离视口边缘的最小距离
const DRAG_THRESHOLD = 5; // 超过这个位移才算拖动，否则按点击处理
const CORNER_HYSTERESIS = 6; // 角落换边时的回差，避免两条边来回抖动
const TRIGGER_SIZE = {
  horizontal: { width: 108, height: 42 }, // 贴在上 / 下边
  vertical: { width: 42, height: 108 }, // 贴在左 / 右边
};

const isHorizontalEdge = (edge) => edge === 'top' || edge === 'bottom';
const triggerSizeFor = (edge) => (isHorizontalEdge(edge) ? TRIGGER_SIZE.horizontal : TRIGGER_SIZE.vertical);
const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

function readViewport() {
  const root = document.documentElement;
  return {
    width: root.clientWidth || window.innerWidth,
    height: root.clientHeight || window.innerHeight,
  };
}

/* 选出离指针最近的边；当前所在边享有 CORNER_HYSTERESIS 的优先权。 */
function pickNearestEdge(x, y, viewport, currentEdge) {
  const distances = {
    top: y,
    right: viewport.width - x,
    bottom: viewport.height - y,
    left: x,
  };
  let edge = currentEdge;
  let best = distances[edge];
  EDGES.forEach((candidate) => {
    if (candidate !== edge && distances[candidate] < best - CORNER_HYSTERESIS) {
      edge = candidate;
      best = distances[candidate];
    }
  });
  return edge;
}

export default function IndexNav({ current }) {
  const [open, setOpen] = useState(false);
  const [dock, setDock] = useState({ edge: 'top', ratio: 1 });
  const [viewport, setViewport] = useState(readViewport);
  const [dragging, setDragging] = useState(false);
  const [panelSize, setPanelSize] = useState({ width: 224, height: 230 });

  const navRef = useRef(null);
  const triggerRef = useRef(null);
  const linksRef = useRef(null);
  const dockRef = useRef(dock);
  const gestureRef = useRef(null);
  const lastDragEndRef = useRef(-Infinity);

  const commitDock = useCallback((next) => {
    const prev = dockRef.current;
    if (prev.edge === next.edge && prev.ratio === next.ratio) return;
    dockRef.current = next;
    setDock(next);
  }, []);

  /* 视口变化（含滚动条出现 / 消失）时重新约束位置；右上角按比例仍贴右。 */
  useEffect(() => {
    const syncViewport = () => {
      const next = readViewport();
      setViewport((prev) => (
        prev.width === next.width && prev.height === next.height ? prev : next
      ));
    };
    syncViewport();
    window.addEventListener('resize', syncViewport);
    const observer = typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(syncViewport);
    observer?.observe(document.documentElement);
    return () => {
      window.removeEventListener('resize', syncViewport);
      observer?.disconnect();
    };
  }, []);

  /* 目录面板高度随字体 / 缩放变化时，重新读取，用于纵向边缘的居中和防溢出。 */
  useLayoutEffect(() => {
    const el = linksRef.current;
    if (!el) return undefined;
    const measure = () => {
      const width = el.offsetWidth;
      const height = el.offsetHeight;
      setPanelSize((prev) => (
        prev.width === width && prev.height === height ? prev : { width, height }
      ));
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(el);
    return () => observer?.disconnect();
  }, []);

  /* 展开时：点面板外或按 Esc 收起；Esc 后把焦点还给页签。 */
  useEffect(() => {
    if (!open) return undefined;
    const closeOutside = (event) => {
      if (!navRef.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  /* 卸载时兜底：清掉拖动期间加在 body 上的样式。 */
  useEffect(() => () => {
    document.body.classList.remove('is-dragging-index');
  }, []);

  const handlePointerDown = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (event.isPrimary === false) return;

    const rect = event.currentTarget.getBoundingClientRect();
    gestureRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      grabX: event.clientX - rect.left,
      grabY: event.clientY - rect.top,
      moved: false,
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* 个别浏览器不支持指针捕获时，仍可在按钮内拖动 */
    }
  };

  const handlePointerMove = (event) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;

    const dx = event.clientX - gesture.startX;
    const dy = event.clientY - gesture.startY;
    if (!gesture.moved) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      gesture.moved = true;
      setOpen(false);
      setDragging(true);
      document.body.classList.add('is-dragging-index');
      window.getSelection?.()?.removeAllRanges();
    }

    event.preventDefault();
    const nextViewport = readViewport();
    const prevEdge = dockRef.current.edge;
    const edge = pickNearestEdge(event.clientX, event.clientY, nextViewport, prevEdge);

    /* 从竖排换到横排（或反过来）时，重新把指针放到新页签长边的中点，
     * 这样到角落后再往内拖，页签会立即沿新边滑出，而不是先空拖一大段。 */
    if (isHorizontalEdge(edge) !== isHorizontalEdge(prevEdge)) {
      if (isHorizontalEdge(edge)) gesture.grabX = TRIGGER_SIZE.horizontal.width / 2;
      else gesture.grabY = TRIGGER_SIZE.vertical.height / 2;
    }

    const horizontal = isHorizontalEdge(edge);
    const horizontalLimit = Math.max(0, nextViewport.width - TRIGGER_SIZE.horizontal.width);
    const verticalLimit = Math.max(0, nextViewport.height - TRIGGER_SIZE.vertical.height);
    const along = horizontal ? event.clientX - gesture.grabX : event.clientY - gesture.grabY;
    const limit = horizontal ? horizontalLimit : verticalLimit;
    const ratio = limit > 0 ? clamp(along, 0, limit) / limit : 0;

    setViewport((prev) => (
      prev.width === nextViewport.width && prev.height === nextViewport.height ? prev : nextViewport
    ));
    commitDock({ edge, ratio });
  };

  const finishPointer = (event) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    gestureRef.current = null;

    /* 松手后浏览器还会补发一次 click（触屏上可能稍晚），记下结束时间用于忽略它。 */
    if (gesture.moved) lastDragEndRef.current = performance.now();

    setDragging(false);
    document.body.classList.remove('is-dragging-index');
    try {
      if (event.currentTarget.hasPointerCapture?.(gesture.pointerId)) {
        event.currentTarget.releasePointerCapture(gesture.pointerId);
      }
    } catch {
      /* 指针捕获已由浏览器释放时忽略 */
    }
  };

  const handleClick = (event) => {
    /* 拖动结束后的尾随 click 不展开目录；键盘触发的 click（detail 为 0）不受影响。 */
    if (event.detail > 0 && performance.now() - lastDragEndRef.current < 350) return;
    setOpen((value) => !value);
  };

  /* ---------- 根据停靠边与视口计算页签和面板的像素位置 ---------- */
  const { edge, ratio } = dock;
  const size = triggerSizeFor(edge);
  const maxTriggerLeft = Math.max(0, viewport.width - size.width);
  const maxTriggerTop = Math.max(0, viewport.height - size.height);
  let triggerLeft;
  let triggerTop;
  if (edge === 'left') triggerLeft = 0;
  else if (edge === 'right') triggerLeft = maxTriggerLeft;
  else triggerLeft = Math.round(clamp(ratio, 0, 1) * maxTriggerLeft);
  if (edge === 'top') triggerTop = 0;
  else if (edge === 'bottom') triggerTop = maxTriggerTop;
  else triggerTop = Math.round(clamp(ratio, 0, 1) * maxTriggerTop);

  const panelWidth = Math.min(panelSize.width || 224, Math.max(0, viewport.width - VIEWPORT_GUTTER * 2));
  const panelHeight = Math.min(panelSize.height || 230, Math.max(0, viewport.height - VIEWPORT_GUTTER * 2));
  let panelLeft;
  let panelTop;

  if (edge === 'top' || edge === 'bottom') {
    const desiredLeft = triggerLeft + (size.width - panelWidth) / 2;
    const maxPanelLeft = Math.max(VIEWPORT_GUTTER, viewport.width - panelWidth - VIEWPORT_GUTTER);
    panelLeft = clamp(desiredLeft, VIEWPORT_GUTTER, maxPanelLeft);
    panelTop = edge === 'top'
      ? triggerTop + size.height + EDGE_GAP
      : triggerTop - panelHeight - EDGE_GAP;
  } else {
    const desiredTop = triggerTop + (size.height - panelHeight) / 2;
    const maxPanelTop = Math.max(VIEWPORT_GUTTER, viewport.height - panelHeight - VIEWPORT_GUTTER);
    panelTop = clamp(desiredTop, VIEWPORT_GUTTER, maxPanelTop);
    panelLeft = edge === 'right'
      ? triggerLeft - panelWidth - EDGE_GAP
      : triggerLeft + size.width + EDGE_GAP;
  }

  const style = {
    '--nav-left': `${triggerLeft}px`,
    '--nav-top': `${triggerTop}px`,
    '--nav-width': `${size.width}px`,
    '--nav-height': `${size.height}px`,
    '--links-left': `${Math.round(panelLeft - triggerLeft)}px`,
    '--links-top': `${Math.round(panelTop - triggerTop)}px`,
  };

  const navClass = `index-nav${open ? ' open' : ''}${dragging ? ' is-dragging' : ''}`;

  return (
    <nav
      ref={navRef}
      className={navClass}
      data-edge={edge}
      style={style}
      aria-label="页面目录"
    >
      <ul
        ref={linksRef}
        id="index-nav-links"
        className="index-nav__links"
        aria-hidden={!open}
      >
        {LINKS.map((link) => (
          <li key={link.id}>
            <a
              href={link.href}
              className={current === link.id ? 'is-current' : ''}
              aria-current={current === link.id ? 'page' : undefined}
              onClick={() => setOpen(false)}
            >
              {link.label}
            </a>
          </li>
        ))}
        <li className="index-nav__tip" role="presentation">
          <span className="index-nav__tip-grip" aria-hidden="true">⠿</span>
          拖动页签，沿页面边缘移动
        </li>
      </ul>
      <button
        ref={triggerRef}
        type="button"
        className="index-nav__tab"
        aria-expanded={open}
        aria-controls="index-nav-links"
        aria-label={open ? '收起目录' : '展开目录'}
        title="点击展开或收起目录；按住拖动可沿页面边缘调整位置"
        onClick={handleClick}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPointer}
        onPointerCancel={finishPointer}
        onLostPointerCapture={finishPointer}
      >
        <span className="index-nav__arrow" aria-hidden="true">◀</span>
        <span className="index-nav__grip" aria-hidden="true"></span>
        <span className="index-nav__label">目录</span>
      </button>
    </nav>
  );
}
