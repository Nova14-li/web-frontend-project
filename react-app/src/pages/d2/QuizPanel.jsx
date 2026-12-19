/* ---------- 判定题面板（d2 专属） ----------
 * 由 D2.jsx 内联的 quiz 区块拆出：渲染题目、选项、对错反馈与「反例」揭示。
 * 全部为受控 props，选/判/关反例等交互逻辑仍留在 D2.jsx。 */

import { Fragment } from 'react';
import { fill } from '../../lib/utils';

export default function QuizPanel({
  ask,
  dataAsk,
  dataCounter,
  selected,
  wrongOptionId,
  answered,
  tryCount,
  feedback,
  counterExampleVisible,
  onSelect,
  onConfirm,
  onCloseCounter,
}) {
  return (
    <section className="quiz" aria-live="polite">
      <div className="quiz-head">
        <span className="quiz-topic">{fill(dataAsk.topic, { index: ask.index })}</span>
        <span className="quiz-copy">{fill(dataAsk.copy, { child: ask.childN, value: ask.value })}</span>
      </div>
      <div className="options" role="radiogroup" aria-label="返回值回到哪一处">
        {ask.options.map((option) => {
          const cls = [
            'option',
            selected === option.id ? 'selected' : '',
            wrongOptionId === option.id ? 'wrong' : '',
            option.id === ask.slot && tryCount >= 2 ? 'reveal' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <button
              key={option.id}
              type="button"
              className={cls}
              role="radio"
              aria-checked={selected === option.id}
              onClick={() => onSelect(option.id)}
            >
              <span className="opt-where">{option.where}</span>
              <code className="opt-code">
                {option.code.split(/\[\[|\]\]/).map((piece, i) =>
                  piece === '' ? null : i % 2 ? <em key={i}>{piece}</em> : <Fragment key={i}>{piece}</Fragment>,
                )}
              </code>
            </button>
          );
        })}
      </div>
      <div className="quiz-actions">
        <button type="button" className="btn-primary" disabled={answered} onClick={onConfirm}>
          确认
        </button>
        <span className={`feedback${feedback.tone ? ` ${feedback.tone}` : ''}`}>{feedback.text}</span>
      </div>
      {counterExampleVisible && (
        <div className="counter-example">
          <span className="badge ce-badge">{dataCounter.badge}</span>
          <h3 className="ce-title">{dataCounter.title}</h3>
          <ol className="ce-lines">
            {dataCounter.lines.map((line, i) => (
              <li key={i} style={{ animationDelay: `${i * 0.16}s` }}>
                {fill(line, { k: ask.k })}
              </li>
            ))}
          </ol>
          <button type="button" className="ghost" onClick={onCloseCounter}>
            知道了
          </button>
        </div>
      )}
    </section>
  );
}