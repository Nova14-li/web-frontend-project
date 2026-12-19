import { useState } from 'react';

/* ---------- 索引侧边栏：点竖签弹出 / 收起 ----------
 * 由 common.js 的 initIndexNav 迁移而来，三页共用 */

const LINKS = [
  { id: '/', href: '#/', label: '首页' },
  { id: '/d1', href: '#/d1', label: '难点 1 · 独立栈帧' },
  { id: '/d2', href: '#/d2', label: '难点 2 · 返回值回到哪' },
  { id: '/d3', href: '#/d3', label: '难点 3 · 调用次数与栈深' },
];

export default function IndexNav({ current }) {
  const [open, setOpen] = useState(false);

  return (
    <nav className={`index-nav${open ? ' open' : ''}`} aria-label="页面目录">
      <ul className="index-nav__links">
        {LINKS.map((link) => (
          <li key={link.id}>
            <a
              href={link.href}
              className={current === link.id ? 'is-current' : ''}
              aria-current={current === link.id ? 'page' : undefined}
            >
              {link.label}
            </a>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="index-nav__tab"
        aria-expanded={open}
        aria-label={open ? '收起目录' : '展开目录'}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="index-nav__arrow" aria-hidden="true">◀</span>
        <span className="index-nav__label">目录</span>
      </button>
    </nav>
  );
}