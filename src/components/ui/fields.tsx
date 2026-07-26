import { useId, type ReactNode } from 'react'
import { SourceBadge, type FieldSource } from './SourceBadge'

interface TextFieldProps {
  readonly label: string
  readonly value: string
  readonly onChange: (value: string) => void
  readonly source: FieldSource
  readonly required?: boolean
  readonly hint?: string
  readonly error?: string
  readonly placeholder?: string
  readonly type?: 'text' | 'date'
}

export function TextField({
  label,
  value,
  onChange,
  source,
  required,
  hint,
  error,
  placeholder,
  type = 'text',
}: TextFieldProps) {
  const id = useId()

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="flex flex-wrap items-center gap-1.5 text-sm text-ink">
        <span className="font-medium">
          {label}
          {required === true && <span className="ml-0.5 text-bad">*</span>}
        </span>
        <SourceBadge source={source} />
      </label>

      <input
        id={id}
        type={type}
        value={value}
        placeholder={placeholder}
        aria-invalid={error !== undefined}
        onChange={(event) => onChange(event.target.value)}
        className={`h-10 rounded-lg border bg-white px-3 text-sm outline-none transition
          ${
            error !== undefined
              ? 'border-bad ring-2 ring-bad/15'
              : 'border-border-soft focus:border-slate-400 focus:ring-2 focus:ring-slate-900/8'
          }`}
      />

      {error !== undefined ? (
        <p className="text-xs text-bad">{error}</p>
      ) : (
        hint !== undefined && <p className="text-xs leading-snug text-ink-faint">{hint}</p>
      )}
    </div>
  )
}

interface SelectOption<T extends string> {
  readonly value: T
  readonly label: string
}

interface SelectFieldProps<T extends string> {
  readonly label: string
  readonly value: T
  readonly onChange: (value: T) => void
  readonly options: readonly SelectOption<T>[]
  readonly source?: FieldSource
  readonly hint?: string
}

export function SelectField<T extends string>({
  label,
  value,
  onChange,
  options,
  source,
  hint,
}: SelectFieldProps<T>) {
  const id = useId()

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="flex flex-wrap items-center gap-1.5 text-sm text-ink">
        <span className="font-medium">{label}</span>
        {source !== undefined && <SourceBadge source={source} />}
      </label>

      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
        className="h-10 rounded-lg border border-border-soft bg-white px-3 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-900/8"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      {hint !== undefined && <p className="text-xs leading-snug text-ink-faint">{hint}</p>}
    </div>
  )
}

interface ScaleFieldProps {
  readonly label: string
  readonly value: number
  readonly onChange: (value: number) => void
  readonly lowLabel: string
  readonly highLabel: string
  readonly hint?: string
}

/** Шкала 1–5 кнопками: точнее и быстрее, чем ползунок или селект. */
export function ScaleField({
  label,
  value,
  onChange,
  lowLabel,
  highLabel,
  hint,
}: ScaleFieldProps) {
  const values = [1, 2, 3, 4, 5] as const

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-ink">{label}</span>

      <div className="flex gap-1" role="group" aria-label={label}>
        {values.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            onClick={() => onChange(option)}
            className={`h-9 flex-1 rounded-lg border text-sm font-medium transition
              ${
                value === option
                  ? 'border-slate-800 bg-slate-800 text-white'
                  : 'border-border-soft bg-white text-ink-muted hover:border-slate-400 hover:text-ink'
              }`}
          >
            {option}
          </button>
        ))}
      </div>

      <div className="flex justify-between text-[11px] leading-snug text-ink-faint">
        <span>1 — {lowLabel}</span>
        <span>5 — {highLabel}</span>
      </div>

      {hint !== undefined && <p className="text-xs leading-snug text-ink-faint">{hint}</p>}
    </div>
  )
}

interface ToggleFieldProps {
  readonly label: string
  readonly value: boolean
  readonly onChange: (value: boolean) => void
  readonly hint?: string
}

/** Выбор Да/Нет двумя кнопками — состояние всегда видно явно. */
export function ToggleField({ label, value, onChange, hint }: ToggleFieldProps) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border-soft py-2 last:border-b-0">
      <div className="flex flex-col">
        <span className="text-sm text-ink">{label}</span>
        {hint !== undefined && <span className="text-xs text-ink-faint">{hint}</span>}
      </div>

      <div className="flex shrink-0 gap-1" role="group" aria-label={label}>
        <button
          type="button"
          aria-pressed={value}
          onClick={() => onChange(true)}
          className={`h-8 w-14 rounded-lg border text-xs font-medium transition
            ${
              value
                ? 'border-slate-800 bg-slate-800 text-white'
                : 'border-border-soft bg-white text-ink-muted hover:border-slate-400'
            }`}
        >
          Да
        </button>
        <button
          type="button"
          aria-pressed={!value}
          onClick={() => onChange(false)}
          className={`h-8 w-14 rounded-lg border text-xs font-medium transition
            ${
              !value
                ? 'border-slate-500 bg-slate-100 text-ink'
                : 'border-border-soft bg-white text-ink-muted hover:border-slate-400'
            }`}
        >
          Нет
        </button>
      </div>
    </div>
  )
}

interface CardProps {
  readonly title: string
  readonly subtitle?: string
  readonly badge?: ReactNode
  readonly children: ReactNode
}

export function Card({ title, subtitle, badge, children }: CardProps) {
  return (
    <section className="print-avoid-break rounded-xl border border-border-soft bg-surface p-5 sm:p-6">
      <header className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-ink">{title}</h2>
          {subtitle !== undefined && (
            <p className="mt-0.5 text-sm leading-snug text-ink-muted">{subtitle}</p>
          )}
        </div>
        {badge}
      </header>
      {children}
    </section>
  )
}

interface ButtonProps {
  readonly children: ReactNode
  readonly onClick: () => void
  readonly variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  readonly disabled?: boolean
  readonly type?: 'button' | 'submit'
}

const BUTTON_STYLES: Readonly<Record<NonNullable<ButtonProps['variant']>, string>> = {
  primary: 'bg-slate-900 text-white hover:bg-slate-700 disabled:bg-slate-300',
  secondary:
    'border border-border-soft bg-white text-ink hover:border-slate-400 disabled:text-ink-faint',
  ghost: 'text-ink-muted hover:bg-slate-100 hover:text-ink',
  danger: 'border border-bad/30 bg-white text-bad hover:bg-bad-soft',
}

export function Button({
  children,
  onClick,
  variant = 'secondary',
  disabled,
  type = 'button',
}: ButtonProps) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex h-10 items-center justify-center rounded-lg px-4 text-sm font-medium transition disabled:cursor-not-allowed ${BUTTON_STYLES[variant]}`}
    >
      {children}
    </button>
  )
}
