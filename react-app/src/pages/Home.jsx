import Topbar from '../components/Topbar';

/* ---------- 首页：大标题 + 三张并列卡片（由 index.html 迁移而来） ---------- */

const CARDS = [
  {
    tag: '难点 1 · 一步步看',
    title: '每一层递归都有独立的栈帧',
    text: '你是不是也以为，整个递归只有一个 n，每调用一次就被改写一次？动手一步步看：每进入一层 fib，调用栈上就多出一张属于它的栈帧卡片，每一层的 n 同时存在、互不影响。',
    features: ['可以自动播放，也可以一步一步前进、后退', '点开任意一张栈帧，查看这一层的变量', '换一个 n，马上重新演示一遍'],
    href: '#/d1',
  },
  {
    tag: '难点 2 · 你来指路',
    title: 'return 之后回到哪一行',
    text: '一个值算完后，接下来该回到哪一行？程序每算出一个值都会停下来，让你在三个位置里指一指。指对了，值才会落进对应的位置；指错了，你会亲眼看到「回到函数开头」为什么会无限重算。',
    features: ['每算出一个值就停一停，由你指出它该回到哪里', '答对后，返回值会「飞」进对应的位置', '可以关掉提示，挑战自己不看答案'],
    href: '#/d2',
  },
  {
    tag: '难点 3 · 拖一拖',
    title: '调用次数与栈深',
    text: '拖动 n 滑块，看看 fib 到底要调用多少次：n 每加 1，调用次数涨得越来越快，最多能到上千万；而调用栈的深度每次只加 1 层。自己拖一拖，就能感受什么叫「时间爆炸、空间线性」。',
    features: ['拖动滑块（n 从 1 到 32），数字和曲线立刻更新', '一条曲线看调用次数，一条看栈深，差距一眼可见', '按真实速度模拟运行，估算到底要等多久'],
    href: '#/d3',
  },
];

export default function Home() {
  return (
    <>
      <Topbar tag="三步看懂递归与调用栈" />
      <main className="wrap">
        <section className="hero">
          <h1 className="hero-title">递归与调用栈</h1>
          <p className="hero-sub">
            函数调用自己时，系统会用「栈」把每一层的参数、变量和返回地址都记下来。下面三个互动演示，带你一步步看清这个容易绕晕的过程，建议按 1 → 2 → 3 的顺序体验。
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