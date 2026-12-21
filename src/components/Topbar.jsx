/* ---------- 顶部导航条（三页共用，首页入口也用它） ----------
 * 由 src/d1.html 等页面中的 <header class="topbar"> 迁移而来 */

export default function Topbar({ tag }) {
  return (
    <header className="topbar">
      <span className="brand">递归与调用栈</span>
      <span className="tag">{tag}</span>
    </header>
  );
}