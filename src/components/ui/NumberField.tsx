import { useId } from 'react'
import { FIELD_RANGES } from '../../lib/validation'
import { SourceBadge, type FieldSource } from './SourceBadge'

interface NumberFieldProps {
  readonly label: string
  readonly path: string
  readonly value: number | null
  readonly onChange: (value: number | null) => void
  readonly source: FieldSource
  readonly hint?: string
  readonly unit?: string
  readonly error?: string
  readonly step?: number
}

/**
 * Числовое поле. Пустая строка даёт null, а не 0: «не заполнено»
 * и «ноль» ведут себя в расчёте по-разному.
 */
export function NumberField({
  label,
  path,
  value,
  onChange,
  source,
  hint,
  unit,
  error,
  step,
}: NumberFieldProps) {
  const id = useId()
  const range = FIELD_RANGES[path]
  const isRequired = range?.required === true

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="flex flex-wrap items-center gap-1.5 text-sm text-ink">
        <span className="font-medium">
          {label}
          {isRequired && <span className="ml-0.5 text-bad">*</span>}
        </span>
        {unit !== undefined && <span className="text-ink-faint">{unit}</span>}
        <SourceBadge source={source} />
      </label>

      <input
        id={id}
        type="number"
        inputMode="decimal"
        value={value === null ? '' : value}
        min={range?.min}
        max={range?.max}
        step={step ?? (range?.integer === true ? 1 : 'any')}
        aria-invalid={error !== undefined}
        aria-describedby={hint !== undefined ? `${id}-hint` : undefined}
        onChange={(event) => {
          const raw = event.target.value
          if (raw === '') {
            onChange(null)
            return
          }
          const parsed = Number(raw)
          onChange(Number.isFinite(parsed) ? parsed : null)
        }}
        className={`h-10 rounded-lg border bg-white px-3 text-sm tabular-nums outline-none transition
          ${
            error !== undefined
              ? 'border-bad ring-2 ring-bad/15'
              : 'border-border-soft focus:border-slate-400 focus:ring-2 focus:ring-slate-900/8'
          }`}
      />

      {error !== undefined ? (
        <p className="text-xs text-bad">{error}</p>
      ) : (
        hint !== undefined && (
          <p id={`${id}-hint`} className="text-xs leading-snug text-ink-faint">
            {hint}
          </p>
        )
      )}
    </div>
  )
}
