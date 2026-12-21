import { lazy, Suspense, useEffect, useState } from 'react';
import Topbar from './components/Topbar';
import IndexNav from './components/IndexNav';
import Home from './pages/Home';

/* 路由级懒加载：三个难点页各自打包成独立 chunk，首次进入时才下载。
 * 首页保持同步引入（首屏内容），顶部导航和索引侧边栏也同步引入，不参与懒加载。 */
const D1 = lazy(() => import('./pages/d1/D1'));
const D2 = lazy(() => import('./pages/d2/D2'));
const D3 = lazy(() => import('./pages/d3/D3'));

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

/* 路由元信息：共享布局（Topbar / IndexNav）在 App 里统一渲染，
 * 页面组件只负责 <main> 里的内容，懒加载时共享布局不会跟着闪烁或重复挂载。 */
const ROUTES = {
  '/': {
    tag: '三步看懂递归与调用栈',
    component: Home,
    mainClass: 'wrap',
  },
  '/d1': {
    tag: '难点 1 / 3 · 独立栈帧',
    component: D1,
    current: '/d1',
  },
  '/d2': {
    tag: '难点 2 / 3 · 返回值回到哪',
    component: D2,
    current: '/d2',
  },
  '/d3': {
    tag: '难点 3 / 3 · 调用次数与栈深',
    component: D3,
    current: '/d3',
    shellClass: 'd3',
  },
};

export default function App() {
  const route = useRoute();
  const meta = ROUTES[route] || ROUTES['/'];
  const Page = meta.component;

  const shell = (
    <>
      <Topbar tag={meta.tag} />
      <Suspense
        fallback={(
          <main className={meta.mainClass || 'wrap'}>
            <p className="status">正在加载，请稍候…</p>
          </main>
        )}
      >
        <Page />
      </Suspense>
      {meta.current && <IndexNav current={meta.current} />}
    </>
  );

  /* d3 的样式全部挂在 .d3 作用域下，原来由 D3 自己包一层；
   * 现在导航栏也由 App 渲染，所以把外壳放到 App，保证 .d3 .topbar 等规则继续生效。 */
  return meta.shellClass ? <div className={meta.shellClass}>{shell}</div> : shell;
}
