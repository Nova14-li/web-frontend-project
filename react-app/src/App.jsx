import { useEffect, useState } from 'react';
import Home from './pages/Home';
import D1 from './pages/d1/D1';
import D2 from './pages/d2/D2';
import D3 from './pages/d3/D3';

/* ---------- 极简 hash 路由 ----------
 * 原版是 4 个独立 HTML 页面；React 版用单页 + hash 路由承接，
 * 不引入额外的路由依赖。路由：#/ → 首页，#/d1 → 难点 1，#/d2 → 难点 2，#/d3 → 难点 3。 */

function useRoute() {
  const [route, setRoute] = useState(() => window.location.hash.replace(/^#/, '') || '/');

  useEffect(() => {
    const onChange = () => setRoute(window.location.hash.replace(/^#/, '') || '/');
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  return route;
}

export default function App() {
  const route = useRoute();

  if (route === '/d1') return <D1 />;
  if (route === '/d2') return <D2 />;
  if (route === '/d3') return <D3 />;
  return <Home />;
}