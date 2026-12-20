import { useId, useState } from 'react'
export function NumberField({
  label,
  inputLabel = label,
  value,
  save,
  positive = false,
  rule,
}: {
  label: string
  inputLabel?: string
  value: number
  save: (n: number) => void
  positive?: boolean
  rule?: { accepts: (n: number) => boolean; message: string; min?: number; max?: number; step?: number }
}) {
  const [draft, setDraft] = useState<string>()
  const [invalid, setInvalid] = useState(false)
  const hint = useId()
  return (
    <label>
      {label}
      <input
        type="number"
        aria-label={inputLabel}
        aria-describedby={invalid ? hint : undefined}
        min={rule?.min}
        max={rule?.max}
        step={rule?.step ?? 'any'}
        value={draft ?? value}
        aria-invalid={invalid}
        onChange={(e) => {
          setDraft(e.target.value)
          setInvalid(false)
        }}
        onKeyDown={(e) => {
          if (!e.nativeEvent.isComposing && e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') {
            setDraft(undefined)
            setInvalid(false)
          }
        }}
        onBlur={() => {
          if (draft === undefined) return
          const n = Number(draft)
          setDraft(undefined)
          if (
            !draft ||
            !Number.isFinite(n) ||
            (positive && (!(n > 0) || !Number.isFinite(1 / n))) ||
            (rule && !rule.accepts(n))
          ) {
            setInvalid(true)
            return
          }
          if (value !== n) save(n)
        }}
      />
      {invalid && (
        <span className="warning" id={hint}>
          {rule?.message ?? (positive ? '양수 필요' : '숫자 필요')}
        </span>
      )}
    </label>
  )
}
