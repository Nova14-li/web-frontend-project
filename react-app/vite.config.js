import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/* ---------- 手动分包与缓存优化 ----------
 * - vendor-react：React 运行时（react / react-dom / scheduler）单独一块。
 *   它们很少变动，单独成块后业务代码更新不会改变该块文件名哈希，
 *   浏览器可以一直命中强缓存。
 * - layout：Topbar / IndexNav 这类共享布局单独成块，入口同步加载，不参与懒加载。
 * - shared-ui / shared：各页面共用的组件、hooks、工具函数。
 *   显式归组可以避免 Rollup 把这些共享模块塞进某个页面 chunk，
 *   导致入口被迫静态依赖 page-d1 / page-d2，页面懒加载失效。
 * - page-d1 / page-d2 / page-d3：三个难点页各自成块，配合 App 里的路由懒加载
 *   按需下载；改一个页面不会让另外两个页面的缓存失效。
 * - page-d2 里的 ReplayPanel 被 D2 动态 import，这里不强行并入 page-d2，
 *   让 Rollup 给它生成独立的懒加载 chunk。
 * - runtime：Vite 的预加载 helper，入口需要同步引用，单独成块避免混进页面 chunk。
 * - 其余 node_modules 统一进 vendor。
 * - 输出文件名保留内容哈希（Vite 默认格式），内容不变则缓存有效。 */
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    cssCodeSplit: true, // 每个异步 chunk 的 CSS 跟着 chunk 按需加载
    rollupOptions: {
      output: {
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
        manualChunks(id) {
          const path = id.replace(/\\/g, '/');
          if (path.includes('/node_modules/')) {
            if (/\/node_modules\/(react|react-dom|scheduler)\//.test(path)) {
              return 'vendor-react';
            }
            return 'vendor';
          }
          // 共享布局：入口同步加载
          if (path.includes('/src/components/Topbar') || path.includes('/src/components/IndexNav')) {
            return 'layout';
          }
          // 页面共用的业务组件 / hooks / 工具
          if (path.includes('/src/components/')) return 'shared-ui';
          if (path.includes('/src/hooks/') || path.includes('/src/lib/')) return 'shared';
          // Vite 动态 import 用到的 modulepreload helper，必须跟着入口同步加载
          if (id.includes('vite/preload-helper')) return 'runtime';
          if (path.includes('/src/pages/d1/')) return 'page-d1';
          if (path.includes('/src/pages/d2/')) {
            // 回溯路径面板已由 React.lazy 动态引入，保持独立 chunk 才能按需加载
            if (path.includes('/src/pages/d2/ReplayPanel')) return undefined;
            return 'page-d2';
          }
          if (path.includes('/src/pages/d3/')) return 'page-d3';
          return undefined;
        },
      },
    },
  },
})
