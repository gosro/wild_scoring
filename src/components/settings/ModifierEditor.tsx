import type { DualModifierConfig, ModifierConfig } from '../../types/profile'

interface ModifierEditorProps {
  readonly label: string
  readonly hint?: string
  readonly value: ModifierConfig
  readonly onChange: (value: ModifierConfig) => void
  readonly thresholdLabel?: string
  readonly changed?: boolean
}

/** Модификатор: порог, величина в баллах и признак активности. */
export function ModifierEditor({
  label,
  hint,
  value,
  onChange,
  thresholdLabel = 'Порог',
  changed,
}: ModifierEditorProps) {
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 ${
        changed === true ? 'border-slate-400 bg-slate-50/60' : 'border-border-soft bg-white'
      } ${value.enabled ? '' : 'opacity-60'}`}
    >
      <label className="flex min-w-0 flex-1 items-start gap-2">
        <input
          type="checkbox"
          checked={value.enabled}
          onChange={(event) => onChange({ ...value, enabled: event.target.checked })}
          className="mt-0.5 h-4 w-4 shrink-0 accent-slate-800"
        />
        <span className="min-w-0">
          <span className="block text-sm text-ink">{label}</span>
          {hint !== undefined && (
            <span className="block text-xs leading-snug text-ink-faint">{hint}</span>
          )}
        </span>
      </label>

      <div className="flex shrink-0 gap-2">
        <NumberCell
          label={thresholdLabel}
          value={value.threshold}
          onChange={(next) => onChange({ ...value, threshold: next })}
        />
        <NumberCell
          label="Баллы"
          value={value.delta}
          onChange={(next) => onChange({ ...value, delta: next })}
        />
      </div>
    </div>
  )
}

interface DualModifierEditorProps {
  readonly label: string
  readonly hint?: string
  readonly value: DualModifierConfig
  readonly onChange: (value: DualModifierConfig) => void
  readonly changed?: boolean
}

/** Модификатор с двумя ступенями порога. */
export function DualModifierEditor({
  label,
  hint,
  value,
  onChange,
  changed,
}: DualModifierEditorProps) {
  return (
    <div
      className={`rounded-lg border p-3 ${
        changed === true ? 'border-slate-400 bg-slate-50/60' : 'border-border-soft bg-white'
      } ${value.enabled ? '' : 'opacity-60'}`}
    >
      <label className="flex items-start gap-2">
        <input
          type="checkbox"
          checked={value.enabled}
          onChange={(event) => onChange({ ...value, enabled: event.target.checked })}
          className="mt-0.5 h-4 w-4 shrink-0 accent-slate-800"
        />
        <span className="min-w-0">
          <span className="block text-sm text-ink">{label}</span>
          {hint !== undefined && (
            <span className="block text-xs leading-snug text-ink-faint">{hint}</span>
          )}
        </span>
      </label>

      <div className="mt-2.5 flex flex-wrap gap-2 pl-6">
        <NumberCell
          label="Порог 1"
          value={value.threshold}
          onChange={(next) => onChange({ ...value, threshold: next })}
        />
        <NumberCell
          label="Баллы 1"
          value={value.delta}
          onChange={(next) => onChange({ ...value, delta: next })}
        />
        <NumberCell
          label="Порог 2"
          value={value.threshold2}
          onChange={(next) => onChange({ ...value, threshold2: next })}
        />
        <NumberCell
          label="Баллы 2"
          value={value.delta2}
          onChange={(next) => onChange({ ...value, delta2: next })}
        />
      </div>
    </div>
  )
}

interface NumberCellProps {
  readonly label: string
  readonly value: number
  readonly onChange: (value: number) => void
}

export function NumberCell({ label, value, onChange }: NumberCellProps) {
  return (
    <label className="flex flex-col gap-0.5">
      <span className="text-[10px] tracking-wide text-ink-faint uppercase">{label}</span>
      <input
        type="number"
        value={value}
        step="any"
        onChange={(event) => {
          const parsed = Number(event.target.value)
          onChange(Number.isFinite(parsed) ? parsed : 0)
        }}
        className="h-8 w-20 rounded border border-border-soft px-2 text-right text-xs tabular-nums outline-none focus:border-slate-400"
      />
    </label>
  )
}
