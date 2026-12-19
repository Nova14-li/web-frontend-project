/* ---------- 顶部解说条：一句话随单步更新（d1 / d2 共用） ---------- */

export default function Narration({ text }) {
  return (
    <p className="narration" aria-live="polite">
      {text}
    </p>
  );
}