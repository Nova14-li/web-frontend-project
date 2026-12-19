/* ---------- 代码面板（d1 步进 / d2 判定共用） ----------
 * 由 common.js 的 createCodePanel 迁移为受控组件：
 * - lines    代码行数组（来自 JSON 的 code）
 * - activeLine 当前高亮行号（1 基）
 * - call      当前行内要圈出的「即将执行的调用」表达式，没有则不画框（d1 虚线框）
 * - sites     当前行内要拆成「调用点」的片段（d2 实底下划线），结构 { line, items: [{ text, active }] }
 *
 * 原版「先铺代码、再 paint 高亮、再叠行内标记」的三步，在 React 里
 * 全部由 props 驱动一次渲染完成；行号交给 CSS 计数器。 */

function renderBody(text, call, sites) {
  if (call) {
    // 用 indexOf 定位而不是写死列号：JSON 里改了写法，框会自动退化成普通文本
    const at = text.indexOf(call);
    if (at < 0) return text;
    return (
      <>
        {text.slice(0, at)}
        <span className="call">{call}</span>
        {text.slice(at + call.length)}
      </>
    );
  }

  if (sites) {
    const parts = [];
    let cursor = 0;
    sites.forEach((site, i) => {
      const at = text.indexOf(site.text, cursor);
      if (at < 0) return;
      if (at > cursor) parts.push(text.slice(cursor, at));
      parts.push(
        <span key={i} className={site.active ? 'site now' : 'site'}>
          {site.text}
        </span>,
      );
      cursor = at + site.text.length;
    });
    if (cursor < text.length) parts.push(text.slice(cursor));
    return <>{parts}</>;
  }

  return text;
}

export default function CodePanel({ lines = [], activeLine, call, sites }) {
  return (
    <ol className="code">
      {lines.map((text, i) => {
        const line = i + 1;
        const siteItems = sites && line === sites.line ? sites.items : null;
        return (
          <li key={line} className={line === activeLine ? 'active' : ''}>
            <span className="code-body">{renderBody(text, line === activeLine ? call : null, siteItems)}</span>
          </li>
        );
      })}
    </ol>
  );
}