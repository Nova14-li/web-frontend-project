import Topbar from '../components/Topbar';

/* ---------- 首页：大标题 + 三张并列卡片（由 index.html 迁移而来） ---------- */

const CARDS = [
  {
    tag: '难点 1 · 步进推演',
    title: '每一层递归都有独立的栈帧',
    text: '函数调用自身时，系统为每一层压入一张栈帧：参数和局部变量各存一份，调用时压栈、返回时弹栈。步进推演里，每压一层就能看到一份独立的 n 同屏并列、颜色不同、互不影响，从而化解「整个递归只有一个 n」的误解。',
    features: ['播放 / 暂停 / 单步前进 / 单步回退 / 重置', '栈帧按深度配色，点击展开变量快照', '改 n 重新生成整条调用序列'],
    href: '#/d1',
  },
  {
    tag: '难点 2 · 操作判定',
    title: 'return 之后回到调用点的下一行',
    text: 'return 不会回到函数开头，而是回到「调用它的那一行」。程序每算出一个值就停下来等你：在代码上指出它该回到哪一处，指对了，值才会被投递进去；指错会播放「回到开头 → 无限重算」的反例。',
    features: ['返回地址判定题 + 对错反馈', '返回值飞行动画 + 回溯路径回放', '提示开关切换难度'],
    href: '#/d2',
  },
  {
    tag: '难点 3 · 参数探索',
    title: '调用次数与栈深',
    text: 'fib 的调用次数随 n 指数增长，最大栈深却只随 n 线性增长：时间会爆炸，空间只是线性。数字都是你自己拖出来的——拖动 n 滑块，调用次数与栈深实时重算并绘制双曲线。',
    features: ['n 滑块（1–32）实时重算', '调用次数 vs 栈深双曲线图', '实测窗口 + 现实时间换算'],
    href: '#/d3',
  },
];

export default function Home() {
  return (
    <>
      <Topbar tag="三个难点 · 交互式演示" />
      <main className="wrap">
        <section className="hero">
          <h1 className="hero-title">递归与调用栈</h1>
          <p className="hero-sub">
            函数调用自身时，系统用栈为每一层保存参数、局部变量和返回地址。下面三个难点，建议按 1 → 2 → 3 的顺序体验。
          </p>
        </section>

        <section className="cards">
          {CARDS.map((card) => (
            <article className="card" key={card.tag}>
              <span className="card-tag">{card.tag}</span>
              <h2 className="card-title">{card.title}</h2>
              <p className="card-text">{card.text}</p>
              <ul className="card-features">
                {card.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
              <a className="card-btn" href={card.href}>进入{card.tag.split(' · ')[0]}</a>
            </article>
          ))}
        </section>
      </main>
    </>
  );
}