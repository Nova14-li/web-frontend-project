/* ---------- 参数输入（d1 的 n / d2 的 n） ----------
 * 由 common.js 的 renderParam 迁移为受控组件。
 * 名称、范围、默认值、说明全部来自 JSON 的 param 字段。 */

export default function ParamInput({ param, value, onChange, onBlur, onKeyDown }) {
  return (
    <label className="param">
      <span>{param.label}</span>
      <input
        type="number"
        inputmode="numeric"
        min={param.min}
        max={param.max}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        onKeyDown={onKeyDown}
      />
    </label>
  );
}