import { useEffect, useState } from 'react';
import Home from './pages/Home';
import D1 from './pages/d1/D1';
import Topbar from './components/Topbar';
import IndexNav from './components/IndexNav';

/* ---------- 极简 hash 路由 ----------
 * 原版是 4 个独立 HTML 页面；React 版用单页 + hash 路由承接，
 * 不引入额外的路由依赖。路由：#/ → 首页，#/d1 → 难点 1，#/d2 / #/d3 待接入。 */

function useRoute() {
  const [route, setRoute] = useState(() => window.location.hash.replace(/^#/, '') || '/');

  useEffect(() => {
    const onChange = () => setRoute(window.location.hash.replace(/^#/, '') || '/');
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  return route;
}

/* d2 / d3 的业务逻辑属于各自页面（本次只重构公用部分），先放一个占位骨架，
 * 复用 Topbar 与 IndexNav，说明这些页面后续接入各自逻辑。 */
function Placeholder({ tag, current, title }) {
  return (
    <>
      <Topbar tag={tag} />
      <main className="wrap">
        <h1 className="page-title">{title}</h1>
        <p className="status">公用部分已迁移到 React，本页业务逻辑待接入。</p>
      </main>
      <IndexNav current={current} />
    </>
  );
}

export default function App() {
  const route = useRoute();

  if (route === '/d1') return <D1 />;
  if (route === '/d2') {
    return <Placeholder tag="难点 2 / 3 · 返回地址与回溯" current="/d2" title="难点 2 · return 之后回到调用点的下一行" />;
  }
  if (route === '/d3') {
    return <Placeholder tag="难点 3 / 3 · 时间与空间代价" current="/d3" title="难点 3 · 调用次数与栈深" />;
  }
  return <Home />;
}